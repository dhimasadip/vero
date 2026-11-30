package auth

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"regexp"
	"strings"
	"time"

	"golang.org/x/crypto/argon2"

	"vero/internal/fault"
	"vero/internal/id"
)

const SessionAge = 30 * 24 * time.Hour

type Identity struct {
	ID      string
	Admin   bool
	Email   string
	Profile Profile
}
type Session struct {
	Hash      string
	ExpiresAt time.Time
}
type Store interface {
	FindSession(ctx context.Context, hash string) (Identity, error)
	Credentials(ctx context.Context, email string) (id, hash string, err error)
	RegisterUser(ctx context.Context, userID, email, hashedPassword string, profile Profile, prior string, session Session) error
	RotateSession(ctx context.Context, userID, prior string, session Session) error
	RevokeSession(ctx context.Context, hash string) error
	UserPassword(ctx context.Context, userID string) (string, error)
	DeleteUser(ctx context.Context, userID string) error
	UserIDByEmail(ctx context.Context, email string) (string, error)
	SavePasswordReset(ctx context.Context, userID, hash string, expires time.Time) error
	RemovePasswordReset(ctx context.Context, hash string) error
	ConfirmPasswordReset(ctx context.Context, hash, prior string, session Session, hashPassword func() string) error
}
type ResetMailer interface {
	Configured() bool
	SendPasswordReset(email, token string) error
}

type Service struct {
	Store  Store
	Mailer ResetMailer
}

func digest(value string) string { h := sha256.Sum256([]byte(value)); return hex.EncodeToString(h[:]) }

var emailPattern = regexp.MustCompile("^[^@[:space:]<>]+@[^@[:space:]<>]+[.][^@[:space:]<>]+$")

func passwordHash(password, salt string) string {
	return base64.RawStdEncoding.EncodeToString(argon2.IDKey([]byte(password), []byte(salt), 2, 64*1024, 2, 32))
}

func (s Service) Current(ctx context.Context, token string) (Identity, error) {
	missing := fault.New(fault.Unauthorized, "Sign in to continue")
	if len(token) != 48 {
		return Identity{}, missing
	}
	result, err := s.Store.FindSession(ctx, digest(token))
	if errors.Is(err, fault.ErrMissing) {
		return result, missing
	}
	return result, err
}

func (s Service) SignIn(ctx context.Context, register bool, name, email, password, prior string) (string, string, error) {
	name, email = strings.TrimSpace(name), strings.ToLower(strings.TrimSpace(email))
	if len(email) > 254 || !emailPattern.MatchString(email) || len(password) < 10 || len(password) > 128 || len(name) > 60 || register && name == "" {
		return "", "", fault.New(fault.Invalid, "Enter a valid email and a password of 10 to 128 characters.")
	}
	var userID string
	var err error
	if register {
		userID = id.New()
		token, session := newSession()
		err = s.Store.RegisterUser(ctx, userID, email, hashPassword(password), NewProfile(name), previousSession(prior), session)
		return userID, token, err
	}

	var saved string
	userID, saved, err = s.Store.Credentials(ctx, email)
	if err != nil && !errors.Is(err, fault.ErrMissing) {
		return "", "", err
	}
	salt, hash, ok := strings.Cut(saved, "$")
	if !ok {
		salt = "invalid-account-constant"
	}
	if result := passwordHash(password, salt); !ok || subtle.ConstantTimeCompare([]byte(result), []byte(hash)) != 1 {
		return "", "", fault.New(fault.Unauthorized, "Email or password is incorrect")
	}
	token, session := newSession()
	err = s.Store.RotateSession(ctx, userID, previousSession(prior), session)
	return userID, token, err
}

func (s Service) SignOut(ctx context.Context, token string) error {
	if token == "" {
		return nil
	}
	return s.Store.RevokeSession(ctx, digest(token))
}

func (s Service) DeleteAccount(ctx context.Context, userID, password string) error {
	saved, err := s.Store.UserPassword(ctx, userID)
	if err != nil {
		return err
	}
	salt, hash, ok := strings.Cut(saved, "$")
	if !ok || len(password) > 128 || subtle.ConstantTimeCompare([]byte(passwordHash(password, salt)), []byte(hash)) != 1 {
		return fault.New(fault.Unauthorized, "Password is incorrect")
	}
	return s.Store.DeleteUser(ctx, userID)
}

func (s Service) RequestReset(ctx context.Context, email string) error {
	email = strings.ToLower(strings.TrimSpace(email))
	if !emailPattern.MatchString(email) || len(email) > 254 {
		return fault.New(fault.Invalid, "Enter a valid email address")
	}
	if s.Mailer == nil || !s.Mailer.Configured() {
		return fault.New(fault.Unavailable, "Password recovery email is unavailable on this instance")
	}
	userID, err := s.Store.UserIDByEmail(ctx, email)
	if errors.Is(err, fault.ErrMissing) {
		return nil
	}
	if err != nil {
		return err
	}
	raw := id.New()
	hash := digest(raw)
	if err = s.Store.SavePasswordReset(ctx, userID, hash, time.Now().Add(20*time.Minute)); err != nil {
		return err
	}
	// Asynchronous delivery gives the same HTTP response for existing and unknown accounts.
	go func() {
		if err := s.Mailer.SendPasswordReset(email, raw); err != nil {
			cleanup, cancel := context.WithTimeout(context.Background(), 3*time.Second)
			defer cancel()
			_ = s.Store.RemovePasswordReset(cleanup, hash)
		}
	}()
	return nil
}

func (s Service) ConfirmReset(ctx context.Context, token, password, prior string) (string, error) {
	if len(token) != 48 || len(password) < 10 || len(password) > 128 {
		return "", fault.New(fault.Invalid, "Use the recovery link and a password of 10 to 128 characters.")
	}
	raw, session := newSession()
	err := s.Store.ConfirmPasswordReset(ctx, digest(token), previousSession(prior), session, func() string { return hashPassword(password) })
	if errors.Is(err, fault.ErrMissing) {
		return "", fault.New(fault.Invalid, "This recovery link is expired or already used")
	}
	return raw, err
}

func previousSession(raw string) string {
	if raw == "" {
		return ""
	}
	return digest(raw)
}

func newSession() (string, Session) {
	raw := id.New()
	return raw, Session{Hash: digest(raw), ExpiresAt: time.Now().Add(SessionAge)}
}

func hashPassword(password string) string {
	salt := id.New()
	return salt + "$" + passwordHash(password, salt)
}
