package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"vero/internal/fault"
	"vero/internal/id"
	"vero/internal/social"
	"vero/internal/workout"
)

func (s *Store) SocialHandle(ctx context.Context, userID string) (string, error) {
	var handle string
	err := s.pool.QueryRow(ctx, "SELECT COALESCE(social_handle,'') FROM users WHERE id=$1", userID).Scan(&handle)
	return handle, translate(err)
}

func (s *Store) SaveSocialHandle(ctx context.Context, userID, handle string) error {
	_, err := s.pool.Exec(ctx, "UPDATE users SET social_handle=$2 WHERE id=$1", userID, handle)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.ConstraintName == "users_social_handle" {
		return fault.New(fault.Conflict, "That handle is already taken")
	}
	return err
}

func (s *Store) SocialPeople(ctx context.Context, userID, view, handle string, limit int) ([]social.Person, error) {
	const query = `
		SELECT u.id,u.social_handle,u.profile->>'name',following.followed_id IS NOT NULL
		FROM users u
		LEFT JOIN follows following ON following.follower_id=$1 AND following.followed_id=u.id
		WHERE u.id<>$1 AND NOT u.disabled AND NOT u.is_demo AND u.social_handle IS NOT NULL AND `
	var filter string
	switch view {
	case "followers":
		filter = `u.social_handle>$2 AND EXISTS (
			SELECT 1 FROM follows WHERE follower_id=u.id AND followed_id=$1)`
	case "following":
		filter = "u.social_handle>$2 AND following.followed_id IS NOT NULL"
	default:
		filter = "u.social_handle=$2"
	}
	rows, err := s.pool.Query(ctx, query+filter+" ORDER BY u.social_handle LIMIT $3", userID, handle, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (social.Person, error) {
		var p social.Person
		err := row.Scan(&p.ID, &p.Handle, &p.Name, &p.Following)
		return p, err
	})
}

func (s *Store) SetFollow(ctx context.Context, userID, personID string, follow bool) error {
	if !follow {
		_, err := s.pool.Exec(ctx, "DELETE FROM follows WHERE follower_id=$1 AND followed_id=$2", userID, personID)
		return err
	}
	handle, err := s.SocialHandle(ctx, userID)
	if err != nil {
		return err
	}
	if handle == "" {
		return fault.New(fault.Conflict, "Set a handle before following people")
	}
	var exists bool
	err = s.pool.QueryRow(ctx, `
		WITH target AS (
			SELECT id FROM users WHERE id=$2 AND social_handle IS NOT NULL AND NOT disabled AND NOT is_demo FOR KEY SHARE
		), added AS (
			INSERT INTO follows(follower_id,followed_id) SELECT $1,target.id FROM target ON CONFLICT DO NOTHING
		)
		SELECT EXISTS(SELECT 1 FROM target)`, userID, personID).Scan(&exists)
	if err == nil && !exists {
		return fault.ErrMissing
	}
	return err
}

const postSelect = `
	SELECT p.id,u.id,u.social_handle,u.profile->>'name',f.followed_id IS NOT NULL,
		p.workout_name,p.workout_day::text,p.minutes,p.completed_sets,p.caption,p.created_at,
		(SELECT count(*) FROM workout_post_likes WHERE post_id=p.id),
		EXISTS(SELECT 1 FROM workout_post_likes WHERE post_id=p.id AND user_id=$1)
	FROM workout_posts p
	JOIN users u ON u.id=p.user_id
	LEFT JOIN follows f ON f.follower_id=$1 AND f.followed_id=p.user_id`

func scanPost(row pgx.Row) (social.Post, error) {
	var p social.Post
	err := row.Scan(&p.ID, &p.Author.ID, &p.Author.Handle, &p.Author.Name, &p.Author.Following,
		&p.Workout.Name, &p.Workout.Day, &p.Workout.Minutes, &p.Workout.CompletedSets,
		&p.Caption, &p.CreatedAt, &p.LikeCount, &p.Liked)
	return p, err
}

func (s *Store) SocialFeed(ctx context.Context, userID string, before time.Time, beforeID string, limit int) ([]social.Post, error) {
	rows, err := s.pool.Query(ctx, postSelect+`
		WHERE (p.user_id=$1 OR f.followed_id IS NOT NULL) AND NOT u.disabled
			AND (p.created_at,p.id)<($2,$3)
		ORDER BY p.created_at DESC,p.id DESC LIMIT $4`, userID, before, beforeID, limit)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (social.Post, error) { return scanPost(row) })
}

type socialQuery interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}

func workoutShare(ctx context.Context, q socialQuery, userID, workoutID string, lock bool) (social.Share, error) {
	var share social.Share
	var w workout.Workout
	query := `SELECT COALESCE(u.social_handle,''),w.document FROM workouts w
		JOIN users u ON u.id=w.user_id WHERE w.user_id=$1 AND w.id=$2`
	if lock {
		query += " FOR UPDATE OF w"
	}
	if err := q.QueryRow(ctx, query, userID, workoutID).Scan(&share.Handle, &w); err != nil {
		return share, translate(err)
	}
	if w.Status != "complete" {
		return share, fault.New(fault.Conflict, "Finish and sync your workout before sharing")
	}
	share.Workout = social.Summarize(w)
	share.Revision = w.Revision
	post, err := scanPost(q.QueryRow(ctx, postSelect+" WHERE p.user_id=$1 AND p.workout_id=$2", userID, workoutID))
	if err == nil {
		share.Post = &post
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return share, err
	}
	return share, nil
}

func (s *Store) WorkoutShare(ctx context.Context, userID, workoutID string) (social.Share, error) {
	return workoutShare(ctx, s.pool, userID, workoutID, false)
}

func (s *Store) PublishWorkout(ctx context.Context, userID, workoutID, caption string, revision int) (social.Post, error) {
	var post social.Post
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		share, err := workoutShare(ctx, tx, userID, workoutID, true)
		if err != nil {
			return err
		}
		if share.Post != nil {
			post = *share.Post
			return nil
		}
		if share.Handle == "" {
			return fault.New(fault.Conflict, "Set a handle before sharing a workout")
		}
		if share.Revision != revision {
			return fault.New(fault.Conflict, "Your workout changed. Reopen the preview before sharing.")
		}
		summary := share.Workout
		postID := id.New()
		_, err = tx.Exec(ctx, `
			INSERT INTO workout_posts(id,user_id,workout_id,workout_name,workout_day,minutes,completed_sets,caption)
			VALUES($1,$2,$3,$4,$5::date,$6,$7,$8)`,
			postID, userID, workoutID, summary.Name, summary.Day, summary.Minutes, summary.CompletedSets, caption)
		if err != nil {
			return err
		}
		post, err = scanPost(tx.QueryRow(ctx, postSelect+" WHERE p.id=$2", userID, postID))
		return err
	})
	return post, err
}

func (s *Store) DeleteWorkoutPost(ctx context.Context, userID, workoutID string) error {
	_, err := s.pool.Exec(ctx, "DELETE FROM workout_posts WHERE user_id=$1 AND workout_id=$2", userID, workoutID)
	return err
}

func (s *Store) SetPostLike(ctx context.Context, userID, postID string, liked bool) (social.Reaction, error) {
	var reaction social.Reaction
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		var visibleID string
		err := tx.QueryRow(ctx, `
			SELECT p.id FROM workout_posts p JOIN users u ON u.id=p.user_id
			WHERE p.id=$2 AND NOT u.disabled AND (p.user_id=$1 OR EXISTS(
				SELECT 1 FROM follows WHERE follower_id=$1 AND followed_id=p.user_id))
			FOR UPDATE OF p`, userID, postID).Scan(&visibleID)
		if err != nil {
			return translate(err)
		}
		if liked {
			_, err = tx.Exec(ctx, "INSERT INTO workout_post_likes(post_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING", visibleID, userID)
		} else {
			_, err = tx.Exec(ctx, "DELETE FROM workout_post_likes WHERE post_id=$1 AND user_id=$2", visibleID, userID)
		}
		if err != nil {
			return err
		}
		reaction.Liked = liked
		return tx.QueryRow(ctx, "SELECT count(*) FROM workout_post_likes WHERE post_id=$1", visibleID).Scan(&reaction.LikeCount)
	})
	return reaction, err
}
