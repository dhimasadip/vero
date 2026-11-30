package httpapi

import (
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"vero/internal/coach"
	"vero/internal/validate"
)

func (s *server) coach(w http.ResponseWriter, r *http.Request, u identity) error {
	var req struct{ Message string }
	if err := decode(w, r, &req); err != nil {
		return err
	}
	req.Message = strings.TrimSpace(req.Message)
	if req.Message == "" || len(req.Message) > 2500 {
		return fail(422, "Enter a message of up to 2500 characters")
	}
	if !u.Profile.AIConsent {
		return fail(403, "Enable AI processing in Settings to use a configured provider.")
	}
	if s.ai == nil {
		return fail(503, "An AI provider is not configured. Workout logging still works.")
	}
	if !s.rate(r) {
		return fail(429, "Too many coaching requests. Try again in a minute.")
	}
	history, err := s.store.ListWorkouts(r.Context(), u.ID, "9999-12-31", "z", 8)
	if err != nil {
		return err
	}
	answer, err := coach.Review(r.Context(), s.ai, history, req.Message)
	if err != nil {
		return err
	}
	write(w, 200, map[string]string{"text": answer})
	return nil
}

func (s *server) coachPlan(w http.ResponseWriter, r *http.Request, u identity) error {
	if s.ai == nil || !u.Profile.AIConsent {
		return fail(503, "Enable a configured AI provider to request a generated draft")
	}
	if !s.rate(r) {
		return fail(429, "Too many coach requests. Try again in a minute.")
	}
	var req struct{ Message string }
	if err := decode(w, r, &req); err != nil {
		return err
	}
	req.Message = strings.TrimSpace(req.Message)
	if req.Message == "" || utf8.RuneCountInString(req.Message) > 400 {
		return fail(422, "Describe the plan you want to draft in up to 400 characters")
	}
	today := validate.DateAt(time.Now(), u.Profile.Timezone)
	check, _ := s.store.LatestCheckIn(r.Context(), u.ID, today)
	if check.Pain {
		return fail(422, "A recent check-in reports pain. Use your own judgment and consult a qualified professional before following a training suggestion.")
	}
	exercises, err := s.store.Catalog(r.Context())
	if err != nil {
		return err
	}
	result, reason, err := coach.Draft(r.Context(), s.ai, u.Profile, exercises, today, req.Message)
	if err != nil {
		return err
	}
	write(w, 200, map[string]any{"program": result, "reason": reason})
	return nil
}
