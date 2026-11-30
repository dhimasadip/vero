package postgres

import (
	"context"
	"time"

	"vero/internal/fault"
	"vero/internal/wellness"
)

func (s *Store) Photos(ctx context.Context, userID string) ([]wellness.Photo, error) {
	rows, err := s.pool.Query(ctx, "SELECT id,day::text,angle FROM progress_photos WHERE user_id=$1 ORDER BY day DESC,id DESC LIMIT 101", userID)
	if err != nil {
		return nil, translate(err)
	}
	defer rows.Close()
	result := make([]wellness.Photo, 0)
	for rows.Next() {
		var item wellness.Photo
		if err = rows.Scan(&item.ID, &item.Day, &item.Angle); err != nil {
			return nil, translate(err)
		}
		result = append(result, item)
	}
	return result, translate(rows.Err())
}

func (s *Store) SavePhoto(ctx context.Context, userID string, item wellness.Photo, contentType string, content []byte) error {
	if s.photoObjects == nil {
		return fault.New(fault.Unavailable, "Photo uploads require object storage on this instance")
	}
	key := "vero/" + item.ID + "." + wellness.PhotoExtension(contentType)
	// Keep a cleanup job until the metadata commits. A crash or a failed upload
	// then leaves a durable record of the object that may need to be deleted.
	if _, err := s.pool.Exec(ctx, "INSERT INTO photo_object_cleanup(object_key,run_after) VALUES($1, now() + interval '5 minutes')", key); err != nil {
		return translate(err)
	}
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return translate(err)
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, "SELECT id FROM users WHERE id=$1 FOR UPDATE", userID); err != nil {
		return translate(err)
	}
	var count int
	if err = tx.QueryRow(ctx, "SELECT count(*) FROM progress_photos WHERE user_id=$1", userID).Scan(&count); err != nil {
		return translate(err)
	}
	if count >= 100 {
		return fault.New(fault.Invalid, "Delete an older photo before adding another")
	}
	if _, err = tx.Exec(ctx, "INSERT INTO progress_photos(user_id,id,day,angle,content_type,object_key) VALUES($1,$2,$3,$4,$5,$6)", userID, item.ID, item.Day, item.Angle, contentType, key); err != nil {
		return translate(err)
	}
	job, err := tx.Exec(ctx, "DELETE FROM photo_object_cleanup WHERE object_key=$1", key)
	if err != nil {
		return translate(err)
	}
	if job.RowsAffected() != 1 {
		return fault.New(fault.Unavailable, "The photo upload expired. Try again.")
	}
	uploadCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	if err = s.photoObjects.Put(uploadCtx, key, contentType, content); err != nil {
		return fault.New(fault.Unavailable, "Object storage could not save your photo. Try again.")
	}
	return translate(tx.Commit(ctx))
}

func (s *Store) DeletePhoto(ctx context.Context, userID, id string) error {
	tag, err := s.pool.Exec(ctx, "DELETE FROM progress_photos WHERE user_id=$1 AND id=$2", userID, id)
	if err != nil {
		return translate(err)
	}
	if tag.RowsAffected() == 0 {
		return fault.New(fault.NotFound, "Photo not found")
	}
	return nil
}

func (s *Store) Photo(ctx context.Context, userID, id string) (wellness.StoredPhoto, error) {
	var photo wellness.StoredPhoto
	err := s.pool.QueryRow(ctx, "SELECT content_type,content,COALESCE(object_key,'') FROM progress_photos WHERE user_id=$1 AND id=$2", userID, id).Scan(&photo.MIME, &photo.Data, &photo.ObjectKey)
	return photo, translate(err)
}

func (s *Store) ReadPhotoObject(ctx context.Context, key string) ([]byte, error) {
	if s.photoObjects == nil {
		return nil, fault.New(fault.Unavailable, "Object storage is unavailable on this instance")
	}
	readCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	content, err := s.photoObjects.Get(readCtx, key)
	if err != nil {
		return nil, fault.New(fault.Unavailable, "Object storage could not load your photo. Try again.")
	}
	return content, nil
}
