package postgres

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"

	"vero/internal/exercise"
	"vero/internal/fault"
)

func (s *Store) Catalog(ctx context.Context) ([]exercise.Exercise, error) {
	rows, err := s.pool.Query(ctx, "SELECT document FROM exercise_catalog ORDER BY id")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	overrides := make(map[string]exercise.Exercise)
	extra := make([]exercise.Exercise, 0)
	for rows.Next() {
		var e exercise.Exercise
		if err = rows.Scan(&e); err != nil {
			return nil, err
		}
		if _, present := exercise.Lookup(e.ID); present {
			overrides[e.ID] = e
		} else {
			extra = append(extra, e)
		}
	}
	if rows.Err() != nil {
		return nil, rows.Err()
	}
	builtin := exercise.Builtin()
	result := make([]exercise.Exercise, 0, len(builtin)+len(extra))
	for _, e := range builtin {
		if v, ok := overrides[e.ID]; ok {
			e = v
		}
		result = append(result, e)
	}
	return append(result, extra...), nil
}

func (t tx) CatalogItem(ctx context.Context, key string) (exercise.Exercise, bool, error) {
	var item exercise.Exercise
	err := t.QueryRow(ctx, "SELECT document FROM exercise_catalog WHERE id=$1", key).Scan(&item)
	if errors.Is(err, pgx.ErrNoRows) {
		item, ok := exercise.Lookup(key)
		return item, ok, nil
	}
	return item, err == nil, translate(err)
}

func (t tx) Exercise(ctx context.Context, userID, id string) (exercise.Exercise, error) {
	item, exists, err := t.CatalogItem(ctx, id)
	if err != nil {
		return item, err
	}
	if !exists {
		err = t.QueryRow(ctx, "SELECT document FROM entries WHERE user_id=$1 AND kind='exercise' AND id=$2", userID, id).Scan(&item)
		if errors.Is(err, pgx.ErrNoRows) {
			return item, fault.New(fault.Invalid, "Exercise is unavailable")
		}
		if err != nil {
			return item, translate(err)
		}
	}
	if item.Archived {
		return item, fault.New(fault.Invalid, "An archived exercise cannot be added")
	}
	return item, nil
}
