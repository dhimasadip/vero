package postgres

import (
	"context"

	"vero/migrations"
)

func (s *Store) ApplySchema(ctx context.Context) error {
	_, err := s.pool.Exec(ctx, migrations.Schema)
	return translate(err)
}
