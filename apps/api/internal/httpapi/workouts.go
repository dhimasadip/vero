package httpapi

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"vero/internal/fitness"
	"vero/internal/id"
	"vero/internal/validate"
	"vero/internal/workout"
)

func (s *server) history(w http.ResponseWriter, r *http.Request, u identity) error {
	day, beforeID := "9999-12-31", "z"
	if cursor := r.URL.Query().Get("before"); cursor != "" {
		d, i, _ := strings.Cut(cursor, "~")
		if !validate.Date(d) || !id.Valid(i) {
			return fail(400, "Invalid history cursor")
		}
		day, beforeID = d, i
	}
	limit := 30
	if v, e := strconv.Atoi(r.URL.Query().Get("limit")); e == nil {
		limit = min(100, max(1, v))
	}
	list, err := s.store.ListWorkouts(r.Context(), u.ID, day, beforeID, limit+1)
	if err != nil {
		return err
	}
	next := ""
	if len(list) > limit {
		list = list[:limit]
		last := list[limit-1]
		next = last.Day + "~" + last.ID
	}
	write(w, 200, map[string]any{"items": list, "next": next})
	return nil
}
func (s *server) workout(w http.ResponseWriter, r *http.Request, u identity) error {
	item, err := s.store.Workout(r.Context(), u.ID, r.PathValue("id"))
	if err != nil {
		return err
	}
	if strings.HasSuffix(r.URL.Path, "/muscles") {
		now := time.Now()
		write(w, 200, map[string]fitness.Metrics{"planned": workout.Calculate(item, true, now), "actual": workout.Calculate(item, false, now)})
		return nil
	}
	write(w, 200, item)
	return nil
}
func (s *server) export(w http.ResponseWriter, r *http.Request, u identity) error {
	ctx := r.Context()
	work, err := s.store.ListWorkouts(ctx, u.ID, "9999-12-31", "z", 100000)
	if err != nil {
		return err
	}
	entries, err := s.store.Entries(ctx, u.ID, 100000)
	if err != nil {
		return err
	}
	w.Header().Set("Content-Disposition", "attachment; filename=vero-export.json")
	write(w, 200, map[string]any{"profile": u.Profile, "workouts": work, "entries": entries})
	return nil
}
