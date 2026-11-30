package admin

import (
	"vero/internal/fault"
)

type Account struct {
	ID       string `json:"id"`
	Email    string `json:"email"`
	Disabled bool   `json:"disabled"`
	Admin    bool   `json:"admin"`
}

type Event struct {
	Time   string `json:"time"`
	Actor  string `json:"actor"`
	Action string `json:"action"`
	Target string `json:"target"`
}

func ValidateAccountChange(actorID, targetID string, targetIsAdmin bool) error {
	if targetID == actorID {
		return fault.New(fault.Invalid, "You cannot change your own access")
	}
	if targetIsAdmin {
		return fault.New(fault.Forbidden, "Administrator accounts are provisioned directly")
	}
	return nil
}
