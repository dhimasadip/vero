package postgres

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"

	"vero/internal/program"
)

func (t tx) ValidateOccurrence(ctx context.Context, userID, id string, revision int) error {
	return program.ValidateOccurrence(ctx, t, userID, id, revision)
}

func (t tx) OccurrenceCandidates(ctx context.Context, userID, id string) ([]program.Program, error) {
	rows, err := t.Query(ctx, "SELECT document FROM entries WHERE user_id=$1 AND kind IN ('program','program-version') AND left($2,length(document->>'id')+1)=(document->>'id')||'-'", userID, id)
	if err != nil {
		return nil, translate(err)
	}
	defer rows.Close()
	var candidates []program.Program
	for rows.Next() {
		var item program.Program
		if err = rows.Scan(&item); err != nil {
			return nil, translate(err)
		}
		candidates = append(candidates, item)
	}
	return candidates, translate(rows.Err())
}

func (t tx) OccurrenceSkipped(ctx context.Context, userID, id string) (bool, error) {
	var skipped bool
	err := t.QueryRow(ctx, "SELECT COALESCE((document->>'skipped')::boolean,false) FROM entries WHERE user_id=$1 AND kind='schedule' AND id=$2", userID, id).Scan(&skipped)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	return skipped, translate(err)
}

func (t tx) WorkoutLinked(ctx context.Context, userID, id string) (bool, error) {
	var linked bool
	err := t.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM workouts WHERE user_id=$1 AND occurrence=$2)", userID, id).Scan(&linked)
	return linked, translate(err)
}

func (t tx) DeactivateOtherPrograms(ctx context.Context, userID, id, today string) error {
	_, err := t.Exec(ctx, "UPDATE entries SET revision=revision+1,document=jsonb_set(jsonb_set(document,'{active}','false'),'{until}',to_jsonb($3::text)) WHERE user_id=$1 AND kind='program' AND id<>$2 AND document->>'active'='true'", userID, id, today)
	return translate(err)
}

func (t tx) SaveProgramVersion(ctx context.Context, userID, id string, previous program.Program) error {
	_, err := t.Exec(ctx, "INSERT INTO entries VALUES($1,'program-version',$2,1,$3)", userID, id, previous)
	return translate(err)
}
