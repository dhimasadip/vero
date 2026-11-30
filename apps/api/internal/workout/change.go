package workout

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"vero/internal/exercise"
	"vero/internal/fault"
	"vero/internal/id"
	"vero/internal/validate"
)

type WriteStore interface {
	Workout(ctx context.Context, userID, id string) (Workout, error)
	SaveWorkout(ctx context.Context, userID string, workout Workout, exists bool) error
	DeleteWorkout(ctx context.Context, userID, id string) error
	ValidateOccurrence(ctx context.Context, userID, id string, revision int) error
	LatestBodyWeight(ctx context.Context, userID, day string) (float64, error)
	Exercise(ctx context.Context, userID, id string) (exercise.Exercise, error)
}

type Change struct {
	ID     string
	Base   int
	Delete bool
	Value  json.RawMessage
}

func ApplyChange(ctx context.Context, store WriteStore, userID string, profileWeight float64, change Change) (any, error) {
	old, err := store.Workout(ctx, userID, change.ID)
	if err != nil && !errors.Is(err, fault.ErrMissing) {
		return nil, err
	}
	exists := err == nil
	if old.Revision != change.Base {
		return nil, fault.New(fault.Conflict, "This workout changed elsewhere. Your local draft is preserved.")
	}
	if change.Delete {
		if !exists {
			return nil, fault.New(fault.NotFound, "Workout not found")
		}
		return nil, store.DeleteWorkout(ctx, userID, change.ID)
	}
	var next Workout
	if json.Unmarshal(change.Value, &next) != nil || next.ID != change.ID || validate.Trim(next.Name, 80) == "" || len([]rune(next.Name)) > 80 || len(next.Notes) > 2500 || !validate.Date(next.Day) || !slices.Contains([]string{"active", "paused", "complete"}, next.Status) {
		return nil, fault.New(fault.Invalid, "Invalid workout details")
	}
	if !exists && next.Status == "paused" || exists && old.Status == "complete" && next.Status != "complete" || next.PausedTotal < 0 {
		return nil, fault.New(fault.Invalid, "Invalid workout transition")
	}
	now := time.Now().UnixMilli()
	if !exists {
		if next.Started < 1 || next.Started > now+300000 {
			return nil, fault.New(fault.Invalid, "Invalid workout start time")
		}
		if next.Occurrence != "" {
			if !id.Valid(next.Occurrence) || next.ProgramVersion < 1 {
				return nil, fault.New(fault.Invalid, "Invalid scheduled workout")
			}
			if err := store.ValidateOccurrence(ctx, userID, next.Occurrence, next.ProgramVersion); err != nil {
				return nil, err
			}
		}
		next.BodyKg = profileWeight
		if measured, err := store.LatestBodyWeight(ctx, userID, next.Day); err == nil && measured > 0 {
			next.BodyKg = measured
		}
	} else {
		next.BodyKg, next.Started, next.Occurrence, next.ProgramVersion = old.BodyKg, old.Started, old.Occurrence, old.ProgramVersion
	}
	if next.Status == "complete" {
		if next.Ended < next.Started || next.Ended > now+300000 {
			return nil, fault.New(fault.Invalid, "Invalid workout end time")
		}
		if exists && old.Status == "complete" {
			next.Ended, next.PausedTotal = old.Ended, old.PausedTotal
		}
	} else {
		next.Ended = 0
	}
	if next.Status == "paused" {
		if next.Paused < next.Started || next.Paused > now+300000 {
			return nil, fault.New(fault.Invalid, "Invalid pause time")
		}
	} else {
		next.Paused = 0
	}
	prior := make(map[string]exercise.Exercise, len(old.Movements))
	nextIDs := make(map[string]string, len(next.Movements))
	for _, m := range next.Movements {
		nextIDs[m.ID] = m.Exercise.ID
	}
	for _, m := range old.Movements {
		prior[m.ID] = m.Exercise
		if old.Status == "complete" || nextIDs[m.ID] == m.Exercise.ID {
			continue
		}
		for _, set := range m.Sets {
			if set.Done {
				return nil, fault.New(fault.Invalid, "Keep exercises with completed sets when modifying an active workout")
			}
		}
	}
	for i, m := range next.Movements {
		if previous, ok := prior[m.ID]; ok && previous.ID == m.Exercise.ID {
			next.Movements[i].Exercise = previous
			continue
		}
		e, err := store.Exercise(ctx, userID, m.Exercise.ID)
		if err != nil {
			return nil, err
		}
		next.Movements[i].Exercise = e
	}
	if err = ValidateMovements(next.Movements); err != nil {
		return nil, fault.New(fault.Invalid, err.Error())
	}
	if next.Status == "complete" {
		hasWork := false
		for _, move := range next.Movements {
			for _, set := range move.Sets {
				if set.Done {
					hasWork = true
					break
				}
			}
		}
		if !hasWork {
			return nil, fault.New(fault.Invalid, "Log at least one set before finishing")
		}
	}
	next.Revision = old.Revision + 1
	next.Metrics = Calculate(next, false, time.Now())
	return next, store.SaveWorkout(ctx, userID, next, exists)
}
