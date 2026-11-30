package httpapi

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"slices"
	"time"

	"vero/internal/id"
	"vero/internal/validate"
	"vero/internal/wellness"
)

func (s *server) photos(w http.ResponseWriter, r *http.Request, u identity) error {
	if r.Method == http.MethodGet {
		photos, err := s.store.Photos(r.Context(), u.ID)
		if err != nil {
			return err
		}
		write(w, 200, photos)
		return nil
	}
	const maxBytes = wellness.MaxPhotoBytes
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes*4/3+2048)
	var req struct{ Day, Angle, Data string }
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if decoder.Decode(&req) != nil || !validate.Date(req.Day) || !slices.Contains([]string{"Front", "Side", "Back"}, req.Angle) || len(req.Data) > maxBytes*4/3+4 {
		return fail(422, "Choose a JPEG or PNG up to 4 MB and a valid photo date")
	}

	contentType, content, err := wellness.CleanPhoto(req.Data)
	if err != nil {
		return err
	}
	item := wellness.Photo{ID: id.New(), Day: req.Day, Angle: req.Angle}
	if err = s.store.SavePhoto(r.Context(), u.ID, item, contentType, content); err != nil {
		return err
	}
	write(w, 201, item)
	return nil
}

func (s *server) photo(w http.ResponseWriter, r *http.Request, u identity) error {
	photoID := r.PathValue("id")
	if !id.Valid(photoID) {
		return fail(404, "Photo not found")
	}
	if r.Method == http.MethodDelete {
		if err := s.store.DeletePhoto(r.Context(), u.ID, photoID); err != nil {
			return err
		}
		write(w, 200, map[string]bool{"ok": true})
		return nil
	}
	photo, err := s.store.Photo(r.Context(), u.ID, photoID)
	if err != nil {
		return err
	}
	w.Header().Set("Cache-Control", "private, no-store")
	download := r.URL.Query().Get("download") == "1"
	if photo.ObjectKey != "" {
		if s.photosCDN != nil && !download {
			http.Redirect(w, r, s.photosCDN.SignedURL(photo.ObjectKey, time.Now()), http.StatusFound)
			return nil
		}
		photo.Data, err = s.store.ReadPhotoObject(r.Context(), photo.ObjectKey)
		if err != nil {
			return err
		}
	}
	w.Header().Set("Content-Type", photo.MIME)
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	if download {
		w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=vero-progress-%s.%s", photoID, wellness.PhotoExtension(photo.MIME)))
	}
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(photo.Data))
	return nil
}
