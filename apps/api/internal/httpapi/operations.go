package httpapi

import (
	"net/http"

	"vero/internal/operations"
)

func (s *server) applyOperation(w http.ResponseWriter, r *http.Request, u identity) error {
	var op operations.Operation
	if err := decode(w, r, &op); err != nil {
		return err
	}
	result, err := operations.Apply(r.Context(), s.store, u.ID, op)
	if err != nil {
		return err
	}
	write(w, 200, result)
	return nil
}
