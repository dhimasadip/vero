package httpapi

import (
	"compress/gzip"
	"encoding/json"
	"errors"
	"net/http"

	"vero/internal/fault"
	"vero/internal/program"
)

func (s *server) dashboard(w http.ResponseWriter, r *http.Request, u identity) error {
	ctx := r.Context()
	workouts, err := s.store.ListWorkouts(ctx, u.ID, "9999-12-31", "z", 100)
	if err != nil {
		return err
	}
	active, err := s.store.ActiveWorkout(ctx, u.ID)
	if err == nil {
		found := false
		for _, workout := range workouts {
			if workout.ID == active.ID {
				found = true
				break
			}
		}
		if !found {
			workouts = append(workouts, active)
		}
	} else if !errors.Is(err, fault.ErrMissing) {
		return err
	}
	entries, err := s.store.Entries(ctx, u.ID, 750)
	if err != nil {
		return err
	}
	exercises, err := s.store.Catalog(ctx)
	if err != nil {
		return err
	}
	data := map[string]any{"id": u.ID, "admin": u.Admin, "email": u.Email, "profile": u.Profile, "workouts": workouts, "entries": entries, "catalog": exercises, "starterDays": program.StarterDays, "aiConfigured": s.ai != nil}
	if acceptsGzip(r.Header.Get("Accept-Encoding")) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Content-Encoding", "gzip")
		w.Header().Set("Vary", "Accept-Encoding")
		w.WriteHeader(200)
		zip, _ := gzip.NewWriterLevel(w, gzip.BestSpeed)
		defer zip.Close()
		_ = json.NewEncoder(zip).Encode(data)
		return nil
	}
	write(w, 200, data)
	return nil
}
