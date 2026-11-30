package program

import (
	"context"
	"strings"
	"time"

	"vero/internal/fault"
)

type ScheduleStore interface {
	OccurrenceCandidates(ctx context.Context, userID, id string) ([]Program, error)
	OccurrenceSkipped(ctx context.Context, userID, id string) (bool, error)
}

// Resolve scheduled workouts through the athlete's committed plan and version history.
func ValidateOccurrence(ctx context.Context, store ScheduleStore, userID, id string, revision int) error {
	if len(id) < 13 || id[len(id)-11] != '-' {
		return fault.New(fault.Invalid, "Invalid scheduled workout")
	}
	date := id[len(id)-10:]
	parsed, err := time.Parse(time.DateOnly, date)
	if err != nil {
		return fault.New(fault.Invalid, "Invalid scheduled workout date")
	}
	candidates, err := store.OccurrenceCandidates(ctx, userID, id)
	if err != nil {
		return err
	}
	valid := false
	for _, p := range candidates {
		if revision != 0 && p.Revision != revision || !p.Active && p.Until == "" {
			continue
		}
		start, e := time.Parse(time.DateOnly, p.Start)
		if e != nil || date < p.Start || p.Effective != "" && date < p.Effective || p.Until != "" && date >= p.Until || !parsed.Before(start.AddDate(0, 0, 7*p.Weeks)) {
			continue
		}
		weekday := (int(parsed.Weekday())+6)%7 + 1
		slot := strings.TrimSuffix(strings.TrimPrefix(id, p.ID+"-"), "-"+date)
		for _, d := range p.Days {
			if d.ID == slot && d.Weekday == weekday {
				valid = true
				break
			}
		}
	}
	if !valid {
		return fault.New(fault.Conflict, "The scheduled workout changed. Reload the current plan and try again.")
	}
	if revision > 0 {
		skipped, err := store.OccurrenceSkipped(ctx, userID, id)
		if err != nil {
			return err
		}
		if skipped {
			return fault.New(fault.Conflict, "This scheduled workout was skipped")
		}
	}
	return nil
}
