package fault

import "errors"

type Kind uint8

const (
	BadRequest Kind = iota + 1
	Unauthorized
	Forbidden
	NotFound
	Conflict
	Invalid
	RateLimited
	BadGateway
	Unavailable
)

var ErrMissing = errors.New("stored record not found")

type Error struct {
	Kind    Kind
	Message string
}

func (e Error) Error() string { return e.Message }

func New(kind Kind, message string) error {
	return Error{Kind: kind, Message: message}
}
