CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY, email text UNIQUE, password_hash text, profile jsonb NOT NULL,
  is_demo boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS disabled boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS social_handle text CHECK(social_handle ~ '^[a-z0-9_]{3,24}$');
CREATE UNIQUE INDEX IF NOT EXISTS users_social_handle ON users(social_handle) WHERE social_handle IS NOT NULL;
CREATE TABLE IF NOT EXISTS exercise_catalog (id text PRIMARY KEY, document jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS admin_audit (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor text NOT NULL, action text NOT NULL, target text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON auth_sessions(expires_at);
DELETE FROM auth_sessions USING users WHERE auth_sessions.user_id = users.id AND users.is_demo;
CREATE TABLE IF NOT EXISTS workouts (
  user_id text NOT NULL REFERENCES users ON DELETE CASCADE, id text NOT NULL, status text NOT NULL,
  day date NOT NULL, revision int NOT NULL, occurrence text, document jsonb NOT NULL,
  PRIMARY KEY(user_id,id), CHECK(status IN ('active','paused','complete'))
);
CREATE INDEX IF NOT EXISTS workout_history ON workouts(user_id, day DESC, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_workout ON workouts(user_id) WHERE status IN ('active','paused');
CREATE UNIQUE INDEX IF NOT EXISTS one_workout_per_occurrence ON workouts(user_id,occurrence) WHERE occurrence IS NOT NULL;
CREATE TABLE IF NOT EXISTS follows (
  follower_id text NOT NULL REFERENCES users ON DELETE CASCADE,
  followed_id text NOT NULL REFERENCES users ON DELETE CASCADE,
  PRIMARY KEY(follower_id,followed_id), CHECK(follower_id<>followed_id)
);
CREATE INDEX IF NOT EXISTS follows_followed ON follows(followed_id,follower_id);
CREATE TABLE IF NOT EXISTS workout_posts (
  id text PRIMARY KEY, user_id text NOT NULL, workout_id text NOT NULL,
  workout_name text NOT NULL, workout_day date NOT NULL, minutes int NOT NULL CHECK(minutes>=0),
  completed_sets int NOT NULL CHECK(completed_sets>0),
  caption text NOT NULL CHECK(char_length(caption)<=280), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id,workout_id), FOREIGN KEY(user_id,workout_id) REFERENCES workouts ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS workout_posts_feed ON workout_posts(user_id,created_at DESC,id DESC);
CREATE TABLE IF NOT EXISTS workout_post_likes (
  post_id text NOT NULL REFERENCES workout_posts ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES users ON DELETE CASCADE,
  PRIMARY KEY(post_id,user_id)
);
CREATE INDEX IF NOT EXISTS workout_post_likes_user ON workout_post_likes(user_id);
CREATE TABLE IF NOT EXISTS entries (
  user_id text NOT NULL REFERENCES users ON DELETE CASCADE,
  kind text NOT NULL, id text NOT NULL, revision int NOT NULL DEFAULT 1, document jsonb NOT NULL,
  PRIMARY KEY(user_id,kind,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS active_program ON entries(user_id) WHERE kind='program' AND document->>'active'='true';
CREATE TABLE IF NOT EXISTS progress_photos (
  user_id text NOT NULL REFERENCES users ON DELETE CASCADE, id text NOT NULL, day date NOT NULL,
  angle text NOT NULL CHECK(angle IN ('Front','Side','Back')), content_type text NOT NULL, content bytea NOT NULL,
  PRIMARY KEY(user_id,id)
);
ALTER TABLE progress_photos ADD COLUMN IF NOT EXISTS object_key text;
ALTER TABLE progress_photos ALTER COLUMN content DROP NOT NULL;
CREATE INDEX IF NOT EXISTS progress_photos_date ON progress_photos(user_id,day DESC,id DESC);
CREATE TABLE IF NOT EXISTS photo_object_cleanup (
  object_key text PRIMARY KEY, run_after timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS photo_object_cleanup_due ON photo_object_cleanup(run_after,object_key);
CREATE OR REPLACE FUNCTION queue_deleted_photo_object() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.object_key IS NOT NULL THEN
    INSERT INTO photo_object_cleanup(object_key) VALUES (OLD.object_key) ON CONFLICT DO NOTHING;
  END IF;
  RETURN OLD;
END;
$$;
CREATE OR REPLACE TRIGGER progress_photo_object_cleanup AFTER DELETE ON progress_photos
FOR EACH ROW EXECUTE FUNCTION queue_deleted_photo_object();
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS password_reset_user ON password_resets(user_id);
CREATE TABLE IF NOT EXISTS operations (
  user_id text NOT NULL REFERENCES users ON DELETE CASCADE, id text NOT NULL, result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,id)
);

