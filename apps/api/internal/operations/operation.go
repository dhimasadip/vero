package operations

import (
	"context"
	"encoding/json"
	"errors"

	"vero/internal/auth"
	"vero/internal/exercise"
	"vero/internal/fault"
	"vero/internal/id"
	"vero/internal/program"
	"vero/internal/workout"
)

type Operation struct {
	ID     string          `json:"id"`
	Type   string          `json:"type"`
	Entity string          `json:"entity"`
	Base   int             `json:"base"`
	Value  json.RawMessage `json:"value"`
}

type Entry struct {
	Kind     string          `json:"kind"`
	ID       string          `json:"id"`
	Revision int             `json:"revision"`
	Value    json.RawMessage `json:"value"`
}

type Store interface {
	BeginOperation(ctx context.Context) (Transaction, error)
}

type Transaction interface {
	workout.WriteStore
	program.WriteStore
	LockProfile(ctx context.Context, userID string) (auth.Profile, error)
	UpdateProfile(ctx context.Context, userID string, p auth.Profile) error
	OperationResult(ctx context.Context, userID, id string) (json.RawMessage, error)
	SaveOperationResult(ctx context.Context, userID, id string, result any) error
	Entry(ctx context.Context, userID, kind, id string) (Entry, error)
	SaveEntry(ctx context.Context, userID string, entry Entry) error
	DeleteEntry(ctx context.Context, userID, kind, id string) error
	CatalogItem(ctx context.Context, id string) (exercise.Exercise, bool, error)
	WorkoutLinked(ctx context.Context, userID, id string) (bool, error)
	Commit(ctx context.Context) error
	Rollback(ctx context.Context) error
}

func Apply(ctx context.Context, store Store, userID string, op Operation) (any, error) {
	if !id.Valid(op.ID) || !id.Valid(op.Entity) || op.Base < 0 {
		return nil, fault.New(fault.Invalid, "Invalid change identifier")
	}
	tx, err := store.BeginOperation(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	// Lock one account while checking the receipt and applying the change.
	profile, err := tx.LockProfile(ctx, userID)
	if err != nil {
		return nil, err
	}
	saved, err := tx.OperationResult(ctx, userID, op.ID)
	if err == nil {
		return saved, nil
	}
	if !errors.Is(err, fault.ErrMissing) {
		return nil, err
	}

	var value any
	switch op.Type {
	case "workout.put", "workout.delete":
		value, err = workout.ApplyChange(ctx, tx, userID, profile.Weight, workout.Change{ID: op.Entity, Base: op.Base, Delete: op.Type == "workout.delete", Value: op.Value})
	case "profile.put":
		var next auth.Profile
		next, err = auth.ParseProfile(op.Value)
		if err == nil {
			err = tx.UpdateProfile(ctx, userID, next)
		}
		value = next
	case "entry.put", "entry.delete":
		value, err = changeEntry(ctx, tx, userID, profile.Timezone, op)
	default:
		return nil, fault.New(fault.BadRequest, "Unknown change type")
	}
	if err != nil {
		return nil, err
	}
	response := map[string]any{"value": value}
	if err = tx.SaveOperationResult(ctx, userID, op.ID, response); err != nil {
		return nil, err
	}
	if err = tx.Commit(ctx); err != nil {
		return nil, err
	}
	return response, nil
}
