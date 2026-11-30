package postgres

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"

	"vero/internal/auth"
	"vero/internal/fault"
)

func (s *Store) FindSession(ctx context.Context, hash string) (auth.Identity, error) {
	var account auth.Identity
	err := s.pool.QueryRow(ctx, "SELECT u.id,u.admin,COALESCE(u.email,''),u.profile FROM auth_sessions a JOIN users u ON u.id=a.user_id WHERE token_hash=$1 AND expires_at > now() AND NOT u.disabled AND NOT u.is_demo", hash).Scan(&account.ID, &account.Admin, &account.Email, &account.Profile)
	return account, translate(err)
}

func (s *Store) Credentials(ctx context.Context, email string) (id, hash string, err error) {
	err = s.pool.QueryRow(ctx, "SELECT id,password_hash FROM users WHERE email=$1 AND NOT disabled AND NOT is_demo", email).Scan(&id, &hash)
	return id, hash, translate(err)
}

func (s *Store) RegisterUser(ctx context.Context, userID, email, hashedPassword string, profile auth.Profile, prior string, session auth.Session) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return translate(err)
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, "INSERT INTO users(id,email,password_hash,profile) VALUES($1,$2,$3,$4)", userID, email, hashedPassword, profile); err != nil {
		return translate(err)
	}
	if err = saveSession(ctx, tx, userID, prior, session); err != nil {
		return err
	}
	return translate(tx.Commit(ctx))
}

func (s *Store) RotateSession(ctx context.Context, userID, prior string, session auth.Session) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return translate(err)
	}
	defer tx.Rollback(ctx)
	if err = saveSession(ctx, tx, userID, prior, session); err != nil {
		return err
	}
	return translate(tx.Commit(ctx))
}

func saveSession(ctx context.Context, tx pgx.Tx, userID, prior string, session auth.Session) error {
	if prior != "" {
		if _, err := tx.Exec(ctx, "DELETE FROM auth_sessions WHERE token_hash=$1", prior); err != nil {
			return translate(err)
		}
	}
	_, err := tx.Exec(ctx, "INSERT INTO auth_sessions VALUES($1,$2,$3)", session.Hash, userID, session.ExpiresAt)
	return translate(err)
}

func (s *Store) RevokeSession(ctx context.Context, hash string) error {
	_, err := s.pool.Exec(ctx, "DELETE FROM auth_sessions WHERE token_hash=$1", hash)
	return translate(err)
}

func (s *Store) UserPassword(ctx context.Context, userID string) (string, error) {
	var hash string
	err := s.pool.QueryRow(ctx, "SELECT password_hash FROM users WHERE id=$1", userID).Scan(&hash)
	return hash, translate(err)
}

func (s *Store) DeleteUser(ctx context.Context, userID string) error {
	_, err := s.pool.Exec(ctx, "DELETE FROM users WHERE id=$1", userID)
	return translate(err)
}

func (s *Store) UserIDByEmail(ctx context.Context, email string) (string, error) {
	var id string
	err := s.pool.QueryRow(ctx, "SELECT id FROM users WHERE email=$1 AND NOT disabled AND NOT is_demo", email).Scan(&id)
	return id, translate(err)
}

func (s *Store) SavePasswordReset(ctx context.Context, userID, hash string, expires time.Time) error {
	_, err := s.pool.Exec(ctx, "INSERT INTO password_resets VALUES($1,$2,$3)", hash, userID, expires)
	return translate(err)
}

func (s *Store) RemovePasswordReset(ctx context.Context, hash string) error {
	_, err := s.pool.Exec(ctx, "DELETE FROM password_resets WHERE token_hash=$1", hash)
	return translate(err)
}

func (s *Store) ConfirmPasswordReset(ctx context.Context, hash, prior string, session auth.Session, hashPassword func() string) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return translate(err)
	}
	defer tx.Rollback(ctx)
	var id string
	if err = tx.QueryRow(ctx, "SELECT user_id FROM password_resets WHERE token_hash=$1 AND expires_at>now()", hash).Scan(&id); err != nil {
		return translate(err)
	}
	if _, err = tx.Exec(ctx, "SELECT id FROM users WHERE id=$1 FOR UPDATE", id); err != nil {
		return translate(err)
	}
	// Recheck after acquiring the lock since another request may have used the token.
	var exists bool
	if err = tx.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM password_resets WHERE token_hash=$1 AND expires_at>now())", hash).Scan(&exists); err != nil {
		return translate(err)
	}
	if !exists {
		return fault.ErrMissing
	}
	if _, err = tx.Exec(ctx, "UPDATE users SET password_hash=$1 WHERE id=$2", hashPassword(), id); err != nil {
		return translate(err)
	}
	if _, err = tx.Exec(ctx, "DELETE FROM password_resets WHERE user_id=$1", id); err != nil {
		return translate(err)
	}
	if _, err = tx.Exec(ctx, "DELETE FROM auth_sessions WHERE user_id=$1", id); err != nil {
		return translate(err)
	}
	if err = saveSession(ctx, tx, id, prior, session); err != nil {
		return err
	}
	return translate(tx.Commit(ctx))
}
