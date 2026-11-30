package httpapi

import (
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"vero/internal/id"
	"vero/internal/social"
)

const socialPageSize = 30

func (s *server) socialHandle(w http.ResponseWriter, r *http.Request, u identity) error {
	ctx := r.Context()
	var handle string
	if r.Method == http.MethodPut {
		var input struct{ Handle string }
		if err := decode(w, r, &input); err != nil {
			return err
		}
		handle = social.NormalizeHandle(input.Handle)
		if !social.ValidHandle(handle) {
			return fail(422, "Use 3–24 letters, numbers, or underscores for your handle")
		}
		if err := s.store.SaveSocialHandle(ctx, u.ID, handle); err != nil {
			return err
		}
	} else {
		var err error
		handle, err = s.store.SocialHandle(ctx, u.ID)
		if err != nil {
			return err
		}
	}
	write(w, 200, map[string]string{"handle": handle})
	return nil
}

func (s *server) socialPeople(w http.ResponseWriter, r *http.Request, u identity) error {
	query := r.URL.Query()
	view, handle := query.Get("view"), query.Get("after")
	switch view {
	case "search":
		handle = social.NormalizeHandle(query.Get("handle"))
		if !social.ValidHandle(handle) {
			return fail(422, "Enter a handle with 3–24 letters, numbers, or underscores")
		}
	case "followers", "following":
		if handle != "" && !social.ValidHandle(handle) {
			return fail(400, "Invalid people cursor")
		}
	default:
		return fail(400, "Choose a people view")
	}
	items, err := s.store.SocialPeople(r.Context(), u.ID, view, handle, socialPageSize+1)
	if err != nil {
		return err
	}
	next := ""
	if len(items) > socialPageSize {
		items = items[:socialPageSize]
		next = items[socialPageSize-1].Handle
	}
	write(w, 200, map[string]any{"items": items, "next": next})
	return nil
}

func (s *server) follow(w http.ResponseWriter, r *http.Request, u identity) error {
	personID := r.PathValue("id")
	if !id.Valid(personID) || personID == u.ID {
		return fail(422, "Choose another Vero account")
	}
	if err := s.store.SetFollow(r.Context(), u.ID, personID, r.Method == http.MethodPut); err != nil {
		return err
	}
	write(w, 200, map[string]bool{"ok": true})
	return nil
}

func (s *server) socialFeed(w http.ResponseWriter, r *http.Request, u identity) error {
	before, beforeID := time.Date(9999, 12, 31, 0, 0, 0, 0, time.UTC), "z"
	if cursor := r.URL.Query().Get("before"); cursor != "" {
		stamp, itemID, _ := strings.Cut(cursor, "~")
		t, err := time.Parse(time.RFC3339Nano, stamp)
		if err != nil || !id.Valid(itemID) {
			return fail(400, "Invalid feed cursor")
		}
		before, beforeID = t, itemID
	}
	items, err := s.store.SocialFeed(r.Context(), u.ID, before, beforeID, socialPageSize+1)
	if err != nil {
		return err
	}
	next := ""
	if len(items) > socialPageSize {
		items = items[:socialPageSize]
		last := items[socialPageSize-1]
		next = last.CreatedAt.Format(time.RFC3339Nano) + "~" + last.ID
	}
	write(w, 200, map[string]any{"items": items, "next": next})
	return nil
}

func (s *server) workoutShare(w http.ResponseWriter, r *http.Request, u identity) error {
	workoutID := r.PathValue("id")
	if !id.Valid(workoutID) {
		return fail(404, "Workout not found")
	}
	ctx := r.Context()
	switch r.Method {
	case http.MethodGet:
		share, err := s.store.WorkoutShare(ctx, u.ID, workoutID)
		if err != nil {
			return err
		}
		write(w, 200, share)
	case http.MethodPut:
		var input struct {
			Caption  string
			Revision int
		}
		if err := decode(w, r, &input); err != nil {
			return err
		}
		caption := strings.TrimSpace(input.Caption)
		if utf8.RuneCountInString(caption) > 280 || strings.ContainsRune(caption, 0) || input.Revision < 1 {
			return fail(422, "Use a current workout preview and a caption with up to 280 characters")
		}
		post, err := s.store.PublishWorkout(ctx, u.ID, workoutID, caption, input.Revision)
		if err != nil {
			return err
		}
		write(w, 200, post)
	case http.MethodDelete:
		if err := s.store.DeleteWorkoutPost(ctx, u.ID, workoutID); err != nil {
			return err
		}
		write(w, 200, map[string]bool{"ok": true})
	}
	return nil
}

func (s *server) postLike(w http.ResponseWriter, r *http.Request, u identity) error {
	postID := r.PathValue("id")
	if !id.Valid(postID) {
		return fail(404, "Post not found")
	}
	reaction, err := s.store.SetPostLike(r.Context(), u.ID, postID, r.Method == http.MethodPut)
	if err != nil {
		return err
	}
	write(w, 200, reaction)
	return nil
}
