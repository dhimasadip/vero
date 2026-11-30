package postgres

import (
	"context"
	"errors"
	"log"
	"time"

	"github.com/jackc/pgx/v5"
)

func (s *Store) RunPhotoCleanup(ctx context.Context) {
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	for {
		for i := 0; i < 10 && ctx.Err() == nil; i++ {
			worked, err := s.cleanPhotoObject(ctx)
			if err != nil {
				log.Printf("photo object cleanup could not finish (%T)", err)
				break
			}
			if !worked {
				break
			}
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (s *Store) cleanPhotoObject(ctx context.Context) (bool, error) {
	ctx, cancel := context.WithTimeout(ctx, 14*time.Second)
	defer cancel()
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)

	var key string
	err = tx.QueryRow(ctx, `SELECT object_key FROM photo_object_cleanup WHERE run_after <= now()
		ORDER BY run_after,object_key LIMIT 1 FOR UPDATE SKIP LOCKED`).Scan(&key)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}

	deleteCtx, cancelDelete := context.WithTimeout(ctx, 10*time.Second)
	err = s.photoObjects.Delete(deleteCtx, key)
	cancelDelete()
	if err != nil {
		log.Printf("photo object deletion will retry (%T)", err)
		_, err = tx.Exec(ctx, "UPDATE photo_object_cleanup SET run_after=now()+interval '1 minute' WHERE object_key=$1", key)
	} else {
		_, err = tx.Exec(ctx, "DELETE FROM photo_object_cleanup WHERE object_key=$1", key)
	}
	if err != nil {
		return false, err
	}
	return true, tx.Commit(ctx)
}
