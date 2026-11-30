package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"

	"vero/internal/fault"
)

type problem struct {
	Code    int
	Message string
}

func (p problem) Error() string           { return p.Message }
func fail(code int, message string) error { return problem{code, message} }

func acceptsGzip(header string) bool {
	for _, encoding := range strings.Split(header, ",") {
		name, quality, _ := strings.Cut(strings.TrimSpace(encoding), ";")
		if !strings.EqualFold(strings.TrimSpace(name), "gzip") {
			continue
		}
		if quality == "" {
			return true
		}
		q, err := strconv.ParseFloat(strings.TrimPrefix(strings.TrimSpace(quality), "q="), 64)
		return err == nil && q > 0
	}
	return false
}

func write(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(data); err != nil {
		log.Print("response encoding failed")
	}
}
func respond(w http.ResponseWriter, r *http.Request, err error) {
	var p problem
	if errors.As(err, &p) {
		write(w, p.Code, map[string]string{"error": p.Message})
		return
	}
	var rule fault.Error
	if errors.As(err, &rule) {
		status := statusFor(rule.Kind)
		write(w, status, map[string]string{"error": rule.Message})
		return
	}
	if errors.Is(err, fault.ErrMissing) {
		write(w, 404, map[string]string{"error": "Record not found"})
		return
	}
	log.Printf("request %s failed (%T)", w.Header().Get("X-Request-ID"), err)
	write(w, 503, map[string]string{"error": "Vero couldn't save or load that request. Try again."})
}
func decode(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 512*1024)
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	if d.Decode(dst) != nil || d.Decode(new(any)) != io.EOF {
		return fail(400, "Invalid request body")
	}
	return nil
}

func statusFor(kind fault.Kind) int {
	switch kind {
	case fault.BadRequest:
		return http.StatusBadRequest
	case fault.Unauthorized:
		return http.StatusUnauthorized
	case fault.Forbidden:
		return http.StatusForbidden
	case fault.NotFound:
		return http.StatusNotFound
	case fault.Conflict:
		return http.StatusConflict
	case fault.Invalid:
		return http.StatusUnprocessableEntity
	case fault.RateLimited:
		return http.StatusTooManyRequests
	case fault.BadGateway:
		return http.StatusBadGateway
	default:
		return http.StatusServiceUnavailable
	}
}
