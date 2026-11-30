package httpapi

import (
	"context"
	"mime"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"vero/internal/admin"
	"vero/internal/auth"
	"vero/internal/coach"
	"vero/internal/exercise"
	"vero/internal/id"
	"vero/internal/imagekit"
	"vero/internal/operations"
	"vero/internal/social"
	"vero/internal/wellness"
	"vero/internal/workout"
)

type Store interface {
	operations.Store
	Ping(ctx context.Context) error
	ListWorkouts(ctx context.Context, userID, beforeDay, beforeID string, limit int) ([]workout.Workout, error)
	Workout(ctx context.Context, userID, id string) (workout.Workout, error)
	ActiveWorkout(ctx context.Context, userID string) (workout.Workout, error)
	Entries(ctx context.Context, userID string, limit int) ([]operations.Entry, error)
	Catalog(ctx context.Context) ([]exercise.Exercise, error)
	LatestCheckIn(ctx context.Context, userID, day string) (wellness.CheckIn, error)
	AdminAccounts(ctx context.Context) ([]admin.Account, error)
	AuditEvents(ctx context.Context) ([]admin.Event, error)
	SetAccountDisabled(ctx context.Context, actorID, targetID string, disabled bool) error
	SaveCatalogExercise(ctx context.Context, actorID string, item exercise.Exercise) error
	Photos(ctx context.Context, userID string) ([]wellness.Photo, error)
	SavePhoto(ctx context.Context, userID string, item wellness.Photo, mime string, data []byte) error
	DeletePhoto(ctx context.Context, userID, id string) error
	Photo(ctx context.Context, userID, id string) (wellness.StoredPhoto, error)
	ReadPhotoObject(ctx context.Context, key string) ([]byte, error)
	SocialHandle(ctx context.Context, userID string) (string, error)
	SaveSocialHandle(ctx context.Context, userID, handle string) error
	SocialPeople(ctx context.Context, userID, view, handle string, limit int) ([]social.Person, error)
	SetFollow(ctx context.Context, userID, personID string, follow bool) error
	SocialFeed(ctx context.Context, userID string, before time.Time, beforeID string, limit int) ([]social.Post, error)
	WorkoutShare(ctx context.Context, userID, workoutID string) (social.Share, error)
	PublishWorkout(ctx context.Context, userID, workoutID, caption string, revision int) (social.Post, error)
	DeleteWorkoutPost(ctx context.Context, userID, workoutID string) error
	SetPostLike(ctx context.Context, userID, postID string, liked bool) (social.Reaction, error)
}

type server struct {
	store     Store
	accounts  auth.Service
	ai        coach.Provider
	photosCDN *imagekit.Delivery
	secure    bool
	limiter   map[string]attempts
	mu        sync.Mutex
}

func New(store Store, accounts auth.Service, provider coach.Provider, photosCDN *imagekit.Delivery, secure bool, web string) http.Handler {
	s := &server{store: store, accounts: accounts, ai: provider, photosCDN: photosCDN, secure: secure, limiter: map[string]attempts{}}
	return s.routes(web)
}

func (s *server) routes(web string) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if s.store.Ping(ctx) != nil {
			write(w, 503, map[string]string{"error": "Database is unavailable"})
			return
		}
		write(w, 200, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /api/v1/dashboard", s.withUser(s.dashboard))
	mux.HandleFunc("GET /api/v1/admin", s.withAdmin(s.adminOverview))
	mux.HandleFunc("PUT /api/v1/admin/{kind}/{id}", s.withAdmin(s.adminMutation))
	mux.HandleFunc("GET /api/v1/workouts", s.withUser(s.history))
	mux.HandleFunc("GET /api/v1/workouts/{id}", s.withUser(s.workout))
	mux.HandleFunc("GET /api/v1/workouts/{id}/muscles", s.withUser(s.workout))
	mux.HandleFunc("GET /api/v1/social/handle", s.withUser(s.socialHandle))
	mux.HandleFunc("PUT /api/v1/social/handle", s.withUser(s.socialHandle))
	mux.HandleFunc("GET /api/v1/social/people", s.withUser(s.socialPeople))
	mux.HandleFunc("PUT /api/v1/social/following/{id}", s.withUser(s.follow))
	mux.HandleFunc("DELETE /api/v1/social/following/{id}", s.withUser(s.follow))
	mux.HandleFunc("GET /api/v1/social/feed", s.withUser(s.socialFeed))
	mux.HandleFunc("GET /api/v1/social/workouts/{id}", s.withUser(s.workoutShare))
	mux.HandleFunc("PUT /api/v1/social/workouts/{id}", s.withUser(s.workoutShare))
	mux.HandleFunc("DELETE /api/v1/social/workouts/{id}", s.withUser(s.workoutShare))
	mux.HandleFunc("PUT /api/v1/social/posts/{id}/like", s.withUser(s.postLike))
	mux.HandleFunc("DELETE /api/v1/social/posts/{id}/like", s.withUser(s.postLike))
	mux.HandleFunc("POST /api/v1/operations", s.withUser(s.applyOperation))
	mux.HandleFunc("POST /api/v1/auth/{action}", s.authHandler)
	mux.HandleFunc("GET /api/v1/me/export", s.withUser(s.export))
	mux.HandleFunc("DELETE /api/v1/me", s.withUser(s.deleteAccount))
	mux.HandleFunc("POST /api/v1/coach", s.withUser(s.coach))
	mux.HandleFunc("POST /api/v1/coach/plan", s.withUser(s.coachPlan))
	mux.HandleFunc("GET /api/v1/progress-photos", s.withUser(s.photos))
	mux.HandleFunc("POST /api/v1/progress-photos", s.withUser(s.photos))
	mux.HandleFunc("GET /api/v1/progress-photos/{id}", s.withUser(s.photo))
	mux.HandleFunc("DELETE /api/v1/progress-photos/{id}", s.withUser(s.photo))
	mux.HandleFunc("POST /api/v1/auth/password-reset/confirm", s.confirmPasswordReset)
	mux.HandleFunc("GET /api/", func(w http.ResponseWriter, r *http.Request) {
		write(w, 404, map[string]string{"error": "Route not found"})
	})
	if web != "" {
		files := http.FileServer(http.Dir(web))
		mux.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == "/" {
				w.Header().Set("Cache-Control", "no-cache")
				files.ServeHTTP(w, r)
				return
			}
			name := filepath.Join(web, filepath.Clean("/"+r.URL.Path))
			if info, err := os.Stat(name); err == nil && !info.IsDir() {
				if strings.HasPrefix(r.URL.Path, "/assets/") {
					w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
					ext := filepath.Ext(name)
					if ext == ".js" || ext == ".css" {
						w.Header().Set("Vary", "Accept-Encoding")
						if acceptsGzip(r.Header.Get("Accept-Encoding")) && r.Header.Get("Range") == "" {
							if compressed, err := os.Open(name + ".gz"); err == nil {
								defer compressed.Close()
								w.Header().Set("Content-Type", mime.TypeByExtension(ext))
								w.Header().Set("Content-Encoding", "gzip")
								http.ServeContent(w, r, name, info.ModTime(), compressed)
								return
							}
						}
					}
				}
				files.ServeHTTP(w, r)
				return
			}
			if filepath.Ext(r.URL.Path) != "" {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Cache-Control", "no-cache")
			http.ServeFile(w, r, filepath.Join(web, "index.html"))
		})
	}
	imageSources := "'self' data: blob:"
	if s.photosCDN != nil {
		imageSources += " " + s.photosCDN.Origin()
	}
	policy := "default-src 'self'; img-src " + imageSources + "; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "same-origin")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		w.Header().Set("Content-Security-Policy", policy)
		if strings.HasPrefix(r.URL.Path, "/api/") {
			w.Header().Set("Cache-Control", "no-store")
			w.Header().Set("X-Request-ID", id.New())
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			media, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
			if media != "application/json" {
				write(w, 415, map[string]string{"error": "Expected application/json"})
				return
			}
			origin := r.Header.Get("Origin")
			if origin != "" {
				u, e := url.Parse(origin)
				if e != nil || !strings.EqualFold(u.Host, r.Host) || u.Scheme != "http" && u.Scheme != "https" {
					write(w, 403, map[string]string{"error": "Cross-origin writes are disabled"})
					return
				}
			}
			if r.Header.Get("Sec-Fetch-Site") == "cross-site" {
				write(w, 403, map[string]string{"error": "Cross-origin writes are disabled"})
				return
			}
		}
		mux.ServeHTTP(w, r)
	})
}
