# Vero

Vero is a mobile-first training log with a React/TypeScript PWA and a Go/PostgreSQL API. Create an account or sign in to access your training log.

## Repository layout

- `apps/web` owns the React app shell and feature screens. The API client and IndexedDB write queue live under `src/lib`.
- `apps/api/cmd/api` wires the HTTP server, PostgreSQL, and the optional AI and SMTP adapters. Business rules and transactional operations live under `apps/api/internal`.
- `contracts/openapi.yaml` describes the HTTP API. `tools/` contains the local startup scripts and integration checks.

## Run locally

Use Docker from the project root, or run directly in Ubuntu WSL with Node 22.12+, Go 1.25+, and PostgreSQL binaries. The local scripts reuse the project-local Go installation when present.

```bash
cd /home/dhimasadip/coding/vero
docker compose up --build
```

For Ubuntu WSL, configure `DATABASE_URL` for an existing PostgreSQL instance, then run the following.

```bash
cd /home/dhimasadip/coding/vero
bash tools/start.sh
```

Open http://localhost:8771 and choose **Create an account** on your first visit. Keep the startup terminal open while you use Vero. Press Ctrl+C to stop the app. SQL in `apps/api/migrations/schema.sql` is applied at startup and can also be run explicitly with `psql`.

For frontend development, run `bash tools/dev-api.sh` and separately run `npm --prefix apps/web run dev`. Vite proxies the API and serves the client on port 4173.

## Workflows

- Start a planned workout directly from Home or open an empty session. Complete or undo individual sets, log RPE and reps in reserve, replace unperformed exercises, and resume after a reload. Rest time comes from a persisted deadline.
- Set a handle in Friends, follow people by handle, and like the workouts they share. Share one summary per completed workout after it syncs. The post shows the workout name, date, duration, completed set count, and an optional caption to your followers. Remove it from the workout summary.
- Inspect planned and completed muscle maps, filter the exercise catalog, create recurring programs and reusable templates, and move or skip scheduled sessions.
- Log check-ins, sleep, body measurements and cardio. Review volume, exercise strength, adherence, net and gross calorie estimates, and reported soreness. Compare two private progress photos.
- Coach offers reviews from recorded data, starter drafts, and natural-language set previews. A configured provider adds open-ended coaching and validated plan drafts. Generated plans stay inactive until reviewed and activated by the athlete.

## Configuration

Copy [`.env.example`](.env.example) to `.env` in the project root and set `DATABASE_URL` for local startup. You can also export `DATABASE_URL` directly in your terminal. The remaining settings are optional.

Both local scripts load the project root `.env` automatically. Quote values that contain spaces or shell characters. A `DATABASE_URL` exported in the terminal takes precedence.

Docker Compose reads the root `.env` automatically. The bundled PostgreSQL service uses `VERO_DB_USER`, `VERO_DB_NAME`, and `VERO_DB_PASSWORD`. Set these before initializing a new volume. To change credentials or database names for an existing volume, update PostgreSQL and then update `.env`.

### Deploy on a Linux VPS with PostgreSQL already installed

Set `DATABASE_URL` in the VPS project’s `.env` to an existing PostgreSQL database and a dedicated Vero login. The login needs permission to create and update Vero’s tables in that database. For PostgreSQL listening on the same VPS at `127.0.0.1:5432`, the URL looks like this.

```dotenv
DATABASE_URL='postgresql://vero_app:your_password@127.0.0.1:5432/vero?sslmode=disable'
```

URL-encode special characters in the username and password. If Vero is served through an HTTPS reverse proxy, set `VERO_SECURE_COOKIE=true` and set `VERO_APP_ORIGIN` to the public HTTPS origin.

```bash
docker compose -f compose.yaml -f compose.vps.yaml up -d --build app
```

This configuration starts only Vero. It uses the Linux host network so Vero can reach PostgreSQL on loopback, and Vero itself listens on `127.0.0.1:8771` for a reverse proxy running on the VPS.

### Progress photo storage

Create a private S3-compatible bucket in Sumopod Kencana and use its Quick Start values for `VERO_PHOTO_S3_ENDPOINT`, `VERO_PHOTO_S3_REGION`, and `VERO_PHOTO_S3_BUCKET`. Set `VERO_PHOTO_S3_ACCESS_KEY_ID` and `VERO_PHOTO_S3_SECRET_ACCESS_KEY` from the bucket’s Credentials tab. The login needs permission to put, read, and delete objects directly under `vero/`. Keep access to earlier object keys if the bucket contains uploads from another release. Use an unversioned bucket so deletions remove stored objects. See [Sumopod’s access guide](https://docs.sumopod.com/guides/object-storage/access-bucket).

Vero uses virtual-hosted addressing by default. Set `VERO_PHOTO_S3_PATH_STYLE=true` if your S3 service requires the bucket name in the request path. Restart Vero after changing the settings. New uploads require the bucket. Existing photos stored in PostgreSQL remain available to their owners. Deleting a photo or account stops Vero from issuing new links and queues object cleanup. Previously issued ImageKit links can remain valid until they expire.

For ImageKit delivery, add the private Sumopod bucket as an [S3-compatible origin](https://imagekit.io/docs/integration/s3-compatible-storage) with read-only credentials. Set the origin's **Bucket folder** to `/` because each object key already includes `vero/`. Attach this origin to your ImageKit URL endpoint and enable **Restrict all requests** for unsigned images before using the endpoint. See [ImageKit's signed URL settings](https://imagekit.io/docs/media-delivery-basic-security).

Set `VERO_IMAGEKIT_URL_ENDPOINT` to that endpoint and `VERO_IMAGEKIT_PRIVATE_KEY` to the private ImageKit API key in Vero's server `.env`. Vero verifies ownership before redirecting to a one-minute signed link. The download button continues to return the original image through Vero.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL DSN for local scripts or the existing VPS database |
| `VERO_DB_USER`, `VERO_DB_NAME`, `VERO_DB_PASSWORD` | Credentials and database name for bundled Docker Compose PostgreSQL |
| `VERO_ADDR` | HTTP address, defaults to `127.0.0.1:8771` |
| `VERO_WEB_DIR` | Optional absolute path to built frontend assets |
| `VERO_SECURE_COOKIE` | Set to `true` behind HTTPS |
| `VERO_AI_ENDPOINT`, `VERO_AI_MODEL`, `VERO_AI_KEY` | Optional server-side Chat Completions-compatible endpoint, model, and credential |
| `VERO_APP_ORIGIN` | Browser origin for password reset links |
| `VERO_SMTP_ADDR`, `VERO_SMTP_FROM`, `VERO_SMTP_USER`, `VERO_SMTP_PASSWORD` | Optional SMTP relay with STARTTLS |

The AI adapter sends data only after the athlete enables processing and submits a request. Coach screens chat and plan requests for fitness, nutrition, and general healthcare before generation. A separate check screens generated replies and plan drafts before showing them. No provider or SMTP relay is configured by default. The core tracker runs without either. The repository stores a copy of [the original PRD](docs/vero-PRD-v1.2.md) and the [current API contract](contracts/openapi.yaml).

To enable the local admin console, first register an account, then set `admin = true` for that account in the `users` table with your PostgreSQL administrator connection. The console appears in Settings for authorized users. It supports shared catalog edits, account access, and a change log.

## Data and verification

- Workouts contain versioned exercise snapshots. The Go engine computes workload and training heatmaps in one pass, and indexed history queries use a cursor. Program revisions preserve the plans attached to completed workouts.
- IndexedDB keeps drafts and a serial write queue. PostgreSQL transactions use operation IDs and expected revisions to deduplicate retries and reject stale writes. The service worker caches the application shell and visited assets, while private API responses bypass its cache.
- Account sessions use HttpOnly cookies. Passwords use Argon2id. Exports are scoped to the authenticated athlete. Progress photos are owner-only, re-encoded to strip metadata, and uploaded to the configured private object storage bucket.
- Run `(cd apps/api && go test ./... && go vet ./...)`, `npm --prefix apps/web test`, and `npm --prefix apps/web run build`. With the app running, `node tools/api-smoke.mjs` checks the API and cleans up its synthetic accounts. Set `VERO_TEST_PHOTO_STORAGE=true` to test upload, access, and deletion against configured object storage.

### PRD status

This is a runnable local implementation. Full production release work includes provider evaluation, background report jobs, admin expansion, notifications and delivery settings, field-level offline conflict merging, mobile cross-browser coverage, and production load, backup, and restore verification. Program editing supports recurring weeks and future-only revisions, with week-by-week variations still open. See the original PRD for remaining acceptance criteria.

### Artwork

`apps/web/public/workout-hero.webp` is a locally optimized ImageGen asset. The front/back SVG artwork and stable muscle IDs are described in `apps/web/public/anatomy-manifest.json`.

ImageGen prompt

> Generate a photorealistic premium fitness editorial hero photograph for a dark premium gym tracker dashboard. Landscape wide crop roughly 2.1:1. Composition from an athlete's low viewpoint: massive black textured iron barbell weight plates on a loaded bar in the rightmost 55%, a single athletic adult (torso and arms only, dark sleeveless clothing) behind the plates, adjusting the bar at a premium industrial gym. Extreme care for real plausible barbell mechanics and hands, cinematic black and white photography, dramatic cool directional lighting from upper right, subtle dust texture, deep black shadows. Dark empty negative space on LEFT 45% for a UI overlay, no detail on left. Strong impact and distinctly visible metallic subject on right with highlights. Camera pull back enough to show plate and athlete details. No color grading other than neutral grayscale, no text, no lettering, no watermark, no graphics. This is a background asset, no mockup or UI.
