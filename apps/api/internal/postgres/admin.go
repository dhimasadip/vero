package postgres

import (
	"context"

	"github.com/jackc/pgx/v5"

	"vero/internal/admin"
	"vero/internal/exercise"
)

func (s *Store) AdminAccounts(ctx context.Context) ([]admin.Account, error) {
	rows, err := s.pool.Query(ctx, "SELECT id,email,disabled,admin FROM users WHERE NOT is_demo ORDER BY created_at DESC LIMIT 100")
	if err != nil {
		return nil, translate(err)
	}
	defer rows.Close()
	items := make([]admin.Account, 0)
	for rows.Next() {
		var account admin.Account
		if err = rows.Scan(&account.ID, &account.Email, &account.Disabled, &account.Admin); err != nil {
			return nil, translate(err)
		}
		items = append(items, account)
	}
	return items, translate(rows.Err())
}

func (s *Store) AuditEvents(ctx context.Context) ([]admin.Event, error) {
	rows, err := s.pool.Query(ctx, "SELECT created_at::text,actor,action,target FROM admin_audit ORDER BY seq DESC LIMIT 50")
	if err != nil {
		return nil, translate(err)
	}
	defer rows.Close()
	items := make([]admin.Event, 0)
	for rows.Next() {
		var event admin.Event
		if err = rows.Scan(&event.Time, &event.Actor, &event.Action, &event.Target); err != nil {
			return nil, translate(err)
		}
		items = append(items, event)
	}
	return items, translate(rows.Err())
}

func (s *Store) SetAccountDisabled(ctx context.Context, actorID, targetID string, disabled bool) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return translate(err)
	}
	defer tx.Rollback(ctx)

	var isAdmin bool
	if err = tx.QueryRow(ctx, "SELECT admin FROM users WHERE id=$1 AND NOT is_demo FOR UPDATE", targetID).Scan(&isAdmin); err != nil {
		return translate(err)
	}
	if err = admin.ValidateAccountChange(actorID, targetID, isAdmin); err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, "UPDATE users SET disabled=$1 WHERE id=$2", disabled, targetID); err != nil {
		return translate(err)
	}
	action := "users.enable"
	if disabled {
		if _, err = tx.Exec(ctx, "DELETE FROM auth_sessions WHERE user_id=$1", targetID); err != nil {
			return translate(err)
		}
		action = "users.disable"
	}
	if err = saveAudit(ctx, tx, actorID, action, targetID); err != nil {
		return err
	}
	return translate(tx.Commit(ctx))
}

func (s *Store) SaveCatalogExercise(ctx context.Context, actorID string, item exercise.Exercise) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return translate(err)
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, "INSERT INTO exercise_catalog VALUES ($1,$2) ON CONFLICT(id) DO UPDATE SET document=EXCLUDED.document", item.ID, item); err != nil {
		return translate(err)
	}
	if err = saveAudit(ctx, tx, actorID, "catalog.update", item.ID); err != nil {
		return err
	}
	return translate(tx.Commit(ctx))
}

func saveAudit(ctx context.Context, tx pgx.Tx, actorID, action, targetID string) error {
	_, err := tx.Exec(ctx, "INSERT INTO admin_audit(actor,action,target) VALUES($1,$2,$3)", actorID, action, targetID)
	return translate(err)
}
