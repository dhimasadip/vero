package httpapi

import (
	"net/http"

	"vero/internal/admin"
	"vero/internal/exercise"
	"vero/internal/id"
)

func (s *server) withAdmin(fn func(http.ResponseWriter, *http.Request, identity) error) http.HandlerFunc {
	return s.withUser(func(w http.ResponseWriter, r *http.Request, u identity) error {
		if !u.Admin {
			return fail(403, "Administrator access is required")
		}
		return fn(w, r, u)
	})
}

func (s *server) adminOverview(w http.ResponseWriter, r *http.Request, u identity) error {
	ctx := r.Context()
	users, err := s.store.AdminAccounts(ctx)
	if err != nil {
		return err
	}
	events, err := s.store.AuditEvents(ctx)
	if err != nil {
		return err
	}
	catalog, err := s.store.Catalog(ctx)
	if err != nil {
		return err
	}
	write(w, 200, map[string]any{"users": users, "audit": events, "catalog": catalog, "aiConfigured": s.ai != nil})
	return nil
}

func (s *server) adminMutation(w http.ResponseWriter, r *http.Request, u identity) error {
	key := r.PathValue("id")
	if !id.Valid(key) {
		return fail(422, "Invalid record ID")
	}
	ctx := r.Context()
	switch r.PathValue("kind") {
	case "users":
		var req struct{ Disabled bool }
		if err := decode(w, r, &req); err != nil {
			return err
		}
		if err := admin.ValidateAccountChange(u.ID, key, false); err != nil {
			return err
		}
		if err := s.store.SetAccountDisabled(ctx, u.ID, key, req.Disabled); err != nil {
			return err
		}
	case "catalog":
		var item exercise.Exercise
		if err := decode(w, r, &item); err != nil {
			return err
		}
		item.ID = key
		if err := exercise.ValidateCatalog(item); err != nil {
			return err
		}
		if err := s.store.SaveCatalogExercise(ctx, u.ID, item); err != nil {
			return err
		}
	default:
		return fail(404, "Administrative action is unavailable")
	}
	write(w, 200, map[string]bool{"ok": true})
	return nil
}
