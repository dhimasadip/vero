package postgres

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"vero/internal/fault"
	"vero/internal/operations"
	"vero/internal/wellness"
)

type Store struct {
	pool         *pgxpool.Pool
	photoObjects wellness.PhotoObjects
}
type tx struct{ pgx.Tx }

func Open(ctx context.Context, conn string, photoObjects wellness.PhotoObjects) (*Store, error) {
	pool, err := pgxpool.New(ctx, conn)
	if err != nil {
		return nil, err
	}
	return &Store{pool: pool, photoObjects: photoObjects}, nil
}

func (s *Store) Close() { s.pool.Close() }

func (s *Store) Ping(ctx context.Context) error { return s.pool.Ping(ctx) }

func (s *Store) BeginOperation(ctx context.Context) (operations.Transaction, error) {
	transaction, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	return tx{transaction}, nil
}

func translate(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return fault.ErrMissing
	}
	var pg *pgconn.PgError
	if errors.As(err, &pg) && pg.Code == "23505" {
		return fault.New(fault.Conflict, "That change conflicts with an existing record")
	}
	return err
}
