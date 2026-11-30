package httpapi

import (
	"net"
	"net/http"
	"time"

	"vero/internal/auth"
)

type attempts struct {
	deadline time.Time
	count    int
}

func (s *server) rate(r *http.Request) bool {
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	key := host + ":" + r.PathValue("action")
	now := time.Now()
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.limiter) > 1024 {
		for id, a := range s.limiter {
			if now.After(a.deadline) {
				delete(s.limiter, id)
			}
		}
	}
	a := s.limiter[key]
	if now.After(a.deadline) {
		a = attempts{deadline: now.Add(time.Minute)}
	}
	a.count++
	s.limiter[key] = a
	return a.count <= 8
}

type identity = auth.Identity

const cookieName = "vero_session"

func sessionToken(r *http.Request) string {
	cookie, err := r.Cookie(cookieName)
	if err != nil {
		return ""
	}
	return cookie.Value
}

func (s *server) withUser(fn func(http.ResponseWriter, *http.Request, identity) error) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		u, err := s.accounts.Current(r.Context(), sessionToken(r))
		if err == nil {
			err = fn(w, r, u)
		}
		if err != nil {
			respond(w, r, err)
		}
	}
}
func (s *server) cookie(w http.ResponseWriter, raw string, age int) {
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: raw, Path: "/", MaxAge: age, HttpOnly: true, Secure: s.secure, SameSite: http.SameSiteLaxMode})
}

func (s *server) authHandler(w http.ResponseWriter, r *http.Request) {
	action := r.PathValue("action")
	switch action {
	case "password-reset":
		s.requestPasswordReset(w, r)
		return
	case "logout":
		if err := s.accounts.SignOut(r.Context(), sessionToken(r)); err != nil {
			respond(w, r, err)
			return
		}
		s.cookie(w, "", -1)
		write(w, 200, map[string]bool{"ok": true})
		return
	case "register", "login":
	default:
		respond(w, r, fail(404, "Authentication action is unavailable"))
		return
	}
	if !s.rate(r) {
		respond(w, r, fail(429, "Too many attempts. Try again in a minute."))
		return
	}
	var req struct{ Name, Email, Password string }
	if err := decode(w, r, &req); err != nil {
		respond(w, r, err)
		return
	}
	userID, token, err := s.accounts.SignIn(r.Context(), action == "register", req.Name, req.Email, req.Password, sessionToken(r))
	if err != nil {
		respond(w, r, err)
		return
	}
	s.cookie(w, token, int(auth.SessionAge/time.Second))
	write(w, 200, map[string]string{"id": userID})
}

func (s *server) deleteAccount(w http.ResponseWriter, r *http.Request, u identity) error {
	var req struct{ Password string }
	if err := decode(w, r, &req); err != nil {
		return err
	}
	if !s.rate(r) {
		return fail(429, "Too many attempts")
	}
	if err := s.accounts.DeleteAccount(r.Context(), u.ID, req.Password); err != nil {
		return err
	}
	s.cookie(w, "", -1)
	write(w, 200, map[string]bool{"ok": true})
	return nil
}

func (s *server) requestPasswordReset(w http.ResponseWriter, r *http.Request) {
	if !s.rate(r) {
		respond(w, r, fail(429, "Too many requests. Try again in a minute."))
		return
	}
	var req struct{ Email string }
	if err := decode(w, r, &req); err != nil {
		respond(w, r, err)
		return
	}
	if err := s.accounts.RequestReset(r.Context(), req.Email); err != nil {
		respond(w, r, err)
		return
	}
	write(w, 200, map[string]bool{"ok": true})
}

func (s *server) confirmPasswordReset(w http.ResponseWriter, r *http.Request) {
	if !s.rate(r) {
		respond(w, r, fail(429, "Too many attempts. Try again in a minute."))
		return
	}
	var req struct{ Token, Password string }
	if err := decode(w, r, &req); err != nil {
		respond(w, r, err)
		return
	}
	token, err := s.accounts.ConfirmReset(r.Context(), req.Token, req.Password, sessionToken(r))
	if err != nil {
		respond(w, r, err)
		return
	}
	s.cookie(w, token, int(auth.SessionAge/time.Second))
	write(w, 200, map[string]bool{"ok": true})
}
