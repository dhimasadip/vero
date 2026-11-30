package operations

import (
	"context"
	"encoding/json"
	"errors"
	"slices"

	"vero/internal/coach"
	"vero/internal/exercise"
	"vero/internal/fault"
	"vero/internal/program"
	"vero/internal/validate"
	"vero/internal/wellness"
)

type entryInput struct {
	Kind  string          `json:"kind"`
	Value json.RawMessage `json:"value"`
}

func changeEntry(ctx context.Context, tx Transaction, userID, timezone string, op Operation) (any, error) {
	var input entryInput
	if json.Unmarshal(op.Value, &input) != nil || !slices.Contains([]string{"exercise", "favorite", "checkin", "measurement", "program", "template", "schedule", "cardio", "conversation"}, input.Kind) {
		return nil, fault.New(fault.Invalid, "Invalid entry type")
	}
	previous, err := tx.Entry(ctx, userID, input.Kind, op.Entity)
	if err != nil && !errors.Is(err, fault.ErrMissing) {
		return nil, err
	}
	if previous.Revision != op.Base {
		return nil, fault.New(fault.Conflict, "This entry changed elsewhere. Refresh and review the current version.")
	}
	if op.Type == "entry.delete" {
		return nil, tx.DeleteEntry(ctx, userID, input.Kind, op.Entity)
	}

	var value any
	switch input.Kind {
	case "checkin":
		value, err = wellness.ParseCheckIn(op.Entity, input.Value)
	case "measurement":
		value, err = wellness.ParseMeasurement(op.Entity, input.Value)
	case "program":
		value, err = program.Update(ctx, tx, userID, timezone, op.Entity, previous.Revision, input.Value, previous.Value)
	case "template":
		value, err = program.UpdateTemplate(ctx, tx, userID, op.Entity, input.Value)
	case "exercise":
		value, err = personalExercise(ctx, tx, op.Entity, input.Value)
	case "favorite":
		_, err = tx.Exercise(ctx, userID, op.Entity)
		value = true
	case "schedule":
		value, err = changeSchedule(ctx, tx, userID, op.Entity, input.Value)
	case "cardio":
		value, err = wellness.ParseCardio(input.Value)
	case "conversation":
		value, err = coach.ParseConversation(input.Value)
	}
	if err != nil {
		return nil, err
	}
	document, err := json.Marshal(value)
	if err != nil {
		return nil, err
	}
	next := Entry{Kind: input.Kind, ID: op.Entity, Revision: previous.Revision + 1, Value: document}
	return next, tx.SaveEntry(ctx, userID, next)
}

func personalExercise(ctx context.Context, tx Transaction, id string, raw json.RawMessage) (exercise.Exercise, error) {
	var item exercise.Exercise
	if _, exists, err := tx.CatalogItem(ctx, id); err != nil {
		return item, err
	} else if exists {
		return item, fault.New(fault.Forbidden, "The shared catalog is read-only")
	}
	if json.Unmarshal(raw, &item) != nil {
		return item, fault.New(fault.Invalid, "Invalid exercise")
	}
	if err := exercise.ValidatePersonal(item); err != nil {
		return item, err
	}
	item.ID = id
	return item, nil
}

type scheduleChange struct {
	Day     string `json:"day"`
	Skipped bool   `json:"skipped"`
}

func changeSchedule(ctx context.Context, tx Transaction, userID, id string, raw json.RawMessage) (scheduleChange, error) {
	var change scheduleChange
	if json.Unmarshal(raw, &change) != nil || !validate.Date(change.Day) {
		return change, fault.New(fault.Invalid, "Invalid schedule date")
	}
	if err := tx.ValidateOccurrence(ctx, userID, id, 0); err != nil {
		return change, err
	}
	linked, err := tx.WorkoutLinked(ctx, userID, id)
	if err != nil {
		return change, err
	}
	if linked {
		return change, fault.New(fault.Conflict, "This training session has already started")
	}
	return change, nil
}
