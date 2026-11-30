package postgres

import (
	"context"
	"encoding/json"

	"vero/internal/auth"
	"vero/internal/operations"
	"vero/internal/workout"
)

func (t tx) LockProfile(ctx context.Context, userID string) (auth.Profile, error) {
	var profile auth.Profile
	err := t.QueryRow(ctx, "SELECT profile FROM users WHERE id=$1 FOR UPDATE", userID).Scan(&profile)
	return profile, translate(err)
}

func (t tx) UpdateProfile(ctx context.Context, userID string, profile auth.Profile) error {
	_, err := t.Exec(ctx, "UPDATE users SET profile=$1 WHERE id=$2", profile, userID)
	return translate(err)
}

func (t tx) OperationResult(ctx context.Context, userID, id string) (json.RawMessage, error) {
	var result json.RawMessage
	err := t.QueryRow(ctx, "SELECT result FROM operations WHERE user_id=$1 AND id=$2", userID, id).Scan(&result)
	return result, translate(err)
}

func (t tx) SaveOperationResult(ctx context.Context, userID, id string, result any) error {
	_, err := t.Exec(ctx, "INSERT INTO operations(user_id,id,result) VALUES($1,$2,$3)", userID, id, result)
	return translate(err)
}

func (t tx) Entry(ctx context.Context, userID, kind, id string) (operations.Entry, error) {
	entry := operations.Entry{Kind: kind, ID: id}
	err := t.QueryRow(ctx, "SELECT revision,document FROM entries WHERE user_id=$1 AND kind=$2 AND id=$3", userID, kind, id).Scan(&entry.Revision, &entry.Value)
	return entry, translate(err)
}

func (t tx) SaveEntry(ctx context.Context, userID string, entry operations.Entry) error {
	_, err := t.Exec(ctx, "INSERT INTO entries VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,kind,id) DO UPDATE SET revision=EXCLUDED.revision,document=EXCLUDED.document", userID, entry.Kind, entry.ID, entry.Revision, entry.Value)
	return translate(err)
}

func (t tx) DeleteEntry(ctx context.Context, userID, kind, id string) error {
	_, err := t.Exec(ctx, "DELETE FROM entries WHERE user_id=$1 AND kind=$2 AND id=$3", userID, kind, id)
	return translate(err)
}

func (t tx) LatestBodyWeight(ctx context.Context, userID, day string) (float64, error) {
	var measured float64
	err := t.QueryRow(ctx, "SELECT (document->>'weight')::float8 FROM entries WHERE user_id=$1 AND kind='measurement' AND id<=$2 AND COALESCE(document->>'weight','')<>'' ORDER BY id DESC LIMIT 1", userID, day).Scan(&measured)
	return measured, translate(err)
}

func (t tx) Workout(ctx context.Context, userID, id string) (workout.Workout, error) {
	var result workout.Workout
	err := t.QueryRow(ctx, "SELECT document FROM workouts WHERE user_id=$1 AND id=$2", userID, id).Scan(&result)
	return result, translate(err)
}

func (t tx) SaveWorkout(ctx context.Context, userID string, next workout.Workout, exists bool) error {
	var err error
	if exists {
		_, err = t.Exec(ctx, "UPDATE workouts SET status=$3,day=$4,revision=$5,document=$6 WHERE user_id=$1 AND id=$2", userID, next.ID, next.Status, next.Day, next.Revision, next)
	} else {
		var occurrence *string
		if next.Occurrence != "" {
			occurrence = &next.Occurrence
		}
		_, err = t.Exec(ctx, "INSERT INTO workouts VALUES($1,$2,$3,$4,$5,$6,$7)", userID, next.ID, next.Status, next.Day, next.Revision, occurrence, next)
	}
	return translate(err)
}

func (t tx) DeleteWorkout(ctx context.Context, userID, id string) error {
	_, err := t.Exec(ctx, "DELETE FROM workouts WHERE user_id=$1 AND id=$2", userID, id)
	return translate(err)
}
