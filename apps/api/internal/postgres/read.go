package postgres

import (
	"context"

	"vero/internal/operations"
	"vero/internal/wellness"
	"vero/internal/workout"
)

func (s *Store) ListWorkouts(ctx context.Context, id string, beforeDay, beforeID string, limit int) ([]workout.Workout, error) {
	rows, err := s.pool.Query(ctx, "SELECT document FROM workouts WHERE user_id=$1 AND (day,id)<($2::date,$3) ORDER BY day DESC,id DESC LIMIT $4", id, beforeDay, beforeID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	list := make([]workout.Workout, 0)
	for rows.Next() {
		var w workout.Workout
		if err = rows.Scan(&w); err != nil {
			return nil, err
		}
		list = append(list, w)
	}
	return list, rows.Err()
}
func (s *Store) Entries(ctx context.Context, id string, limit int) ([]operations.Entry, error) {
	rows, err := s.pool.Query(ctx, "SELECT kind,id,revision,document FROM entries WHERE user_id=$1 ORDER BY kind,id DESC LIMIT $2", id, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	list := make([]operations.Entry, 0)
	for rows.Next() {
		var v operations.Entry
		if err = rows.Scan(&v.Kind, &v.ID, &v.Revision, &v.Value); err != nil {
			return nil, err
		}
		list = append(list, v)
	}
	return list, rows.Err()
}

func (s *Store) ActiveWorkout(ctx context.Context, userID string) (workout.Workout, error) {
	var item workout.Workout
	err := s.pool.QueryRow(ctx, "SELECT document FROM workouts WHERE user_id=$1 AND status IN ('active','paused')", userID).Scan(&item)
	return item, translate(err)
}
func (s *Store) Workout(ctx context.Context, userID, id string) (workout.Workout, error) {
	var item workout.Workout
	err := s.pool.QueryRow(ctx, "SELECT document FROM workouts WHERE user_id=$1 AND id=$2", userID, id).Scan(&item)
	return item, translate(err)
}
func (s *Store) LatestCheckIn(ctx context.Context, userID, today string) (wellness.CheckIn, error) {
	var check wellness.CheckIn
	err := s.pool.QueryRow(ctx, "SELECT document FROM entries WHERE user_id=$1 AND kind='checkin' AND id<=$2 ORDER BY id DESC LIMIT 1", userID, today).Scan(&check)
	return check, translate(err)
}
