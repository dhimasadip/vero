package exercise

import (
	"slices"

	"vero/internal/fault"
	"vero/internal/validate"
)

func ValidateCatalog(e Exercise) error {
	if validate.Trim(e.Name, 80) == "" || len(e.Name) > 160 || len(e.Cue) > 2000 || len(e.Equipment) > 80 || len(e.Pattern) > 80 || len(e.Aliases) > 250 || len(e.Primary)+len(e.Secondary) > 18 || !slices.Contains([]string{"total", "per-hand", "added", "assisted", "bodyweight", "time"}, e.Load) {
		return fault.New(fault.Invalid, "Check the exercise fields")
	}
	for _, ids := range [][]string{e.Primary, e.Secondary} {
		for _, key := range ids {
			if !KnownMuscle(key) {
				return fault.New(fault.Invalid, "Unknown muscle group")
			}
		}
	}
	return nil
}

func ValidatePersonal(e Exercise) error {
	if validate.Trim(e.Name, 80) == "" || len(e.Name) > 160 || len(e.Cue) > 2000 || len(e.Primary)+len(e.Secondary) > 15 || !slices.Contains([]string{"total", "per-hand", "added", "assisted", "bodyweight", "time"}, e.Load) {
		return fault.New(fault.Invalid, "Invalid exercise")
	}
	for _, list := range [][]string{e.Primary, e.Secondary} {
		for _, id := range list {
			if !KnownMuscle(id) {
				return fault.New(fault.Invalid, "Unknown muscle group")
			}
		}
	}
	return nil
}
