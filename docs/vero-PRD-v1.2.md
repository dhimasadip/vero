# Vero — Product Requirements Document

**Version:** 1.2  
**Revision:** Product named Vero; retains v1.1 anatomical muscle visualization and all existing requirements  
**Status:** Proposed baseline for implementation  
**Product:** Vero — AI-assisted gym tracker  
**Platform:** Mobile-first responsive web application / Progressive Web App (PWA)  
**Architecture:** Go backend and React/TypeScript frontend in a single repository, independently deployable

---

## 1. Product overview

Vero is a personal training companion that helps users plan workouts, record training, understand their progress, manage recovery, and make better training decisions. It combines a conventional gym tracker with a deterministic fitness calculation engine and an AI coach that uses the user's own training history, goals, equipment and manually reported physical condition.

The main experience is designed for a phone browser in a gym. Users must be able to start a session quickly, log a set with minimal taps, see their previous performance, use a rest timer, and finish the workout without having to interact with AI. Desktop browsers provide the same functionality with more space for program editing and analytics.

### 1.1 Product vision

The name **Vero** is Italian for true or genuine, reflecting the product’s emphasis on recorded training data, transparent estimates and measurable progress.

> A gym tracker that learns from every workout and helps users decide what to train next, how to progress, and when to recover.

### 1.2 Problems to solve

- Users forget their previous weights, repetitions, exercises and progress.
- Generic training programs do not adapt to individual performance, schedules or available equipment.
- Users struggle to determine when to increase resistance, maintain intensity or reduce training load.
- Sleep, fatigue and soreness are often considered separately from workout planning.
- Manual workout logging can be cumbersome, especially during a gym session.
- Estimated calories burned, training volume and personal records are often scattered across tools.
- General-purpose AI coaches require users to repeatedly explain their fitness history.

### 1.3 Product principles

1. **Mobile first:** prioritize one-handed operation, fast entry and interrupted gym usage.
2. **Tracking first, AI second:** core functions must work without an AI provider.
3. **Personalization through evidence:** recommendations use relevant recorded data rather than fabricated history.
4. **User control:** AI proposes changes; users decide whether to apply them.
5. **Transparent estimates:** distinguish recorded facts from calculated estimates and AI suggestions.
6. **Privacy by design:** physical condition, progress photos and training history are private by default.
7. **Progress over time:** the application rewards sustainable consistency, not training every day regardless of recovery.

## 2. Goals and success metrics

| Goal | Proposed success metric |
|---|---|
| Make logging frictionless | Start a planned workout in at most two taps from the dashboard; complete a prefilled set in one tap. |
| Preserve training data | No acknowledged set writes lost; interrupted sessions are recoverable. |
| Increase workout adherence | Track weekly scheduled-versus-completed workouts among users with active programs. |
| Deliver personalized coaching | Track acceptance, modification and rejection of actionable AI recommendations. |
| Improve user understanding | Track engagement with workout summaries, progress charts and weekly reviews. |
| Deliver responsive mobile UX | Target p75 LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 on representative mobile devices and connections. |
| Control AI costs | Measure AI calls, token usage, cost per active user, latency and failure rate. |

These are proposed targets, not measured results or guarantees. Retention and conversion targets should be established after a baseline is available. The product does not promise specific physical outcomes.

## 3. Target users

| Persona | Needs |
|---|---|
| Beginner | Exercise instructions, manageable workout plans, guidance on how to log and progress. |
| Intermediate gym-goer | Fast set logging, progression history, muscle training balance and adaptable programs. |
| Advanced lifter | Custom programming, RPE/RIR, supersets, deloads, detailed historical comparison. |
| Time-constrained user | Shorter sessions, equipment substitutions, flexible scheduling and quick logging. |
| Body recomposition user | Strength progression, body measurements, consistency and recovery trends. |

Initial scope is individual adult users. Coach/client management, medical rehabilitation and minors-specific experiences are excluded.

## 4. Scope and release priorities

**P0** = foundation / core tracking release; **P1** = AI-assisted product release; **P2** = expanded experience. The full PRD describes the target product, not a single sprint. P0 alone is a usable tracker; the public AI-assisted launch should include the essential P1 coaching capabilities.

| Module | Priority | Scope |
|---|---|---|
| Authentication and profile | P0 | Account, onboarding, goals, units, preferences, limitations |
| Dashboard | P0 | Today, activity, quick actions; P1 AI insights |
| Exercise library | P0 | Catalog, search, filters, custom exercises, instructions |
| Workout tracker | P0 | Sessions, sets, timers, editing, history, autosave |
| Anatomical muscle visualization | P0 core / P1 advanced | Exercise targets, planned and live session maps, completed workout heatmap; period comparison and recovery overlays |
| Training programs | P0 | Manual programs, scheduling, templates; P1 AI generation/adaptation |
| Daily check-in | P0 | Manual sleep, fatigue, soreness and condition |
| Fitness calculation engine | P0 | Calories, volume, records, adherence, strength metrics |
| Calendar and history | P0 | Scheduled, completed and missed workouts |
| Progress analytics | P0 basic / P1 advanced | Exercise progression and records, richer comparison and charts |
| Recovery | P1 | Heuristic readiness, muscle estimates, sleep trends |
| AI workout assistant and coach | P1 | Planning, adaptation, coaching, review, conversational logging |
| Body measurements | P1 | Weight and circumferences, private progress photos |
| Admin | P0 basic / P1 advanced | Catalog administration, AI settings, jobs, audits |
| Cardio | P2 | Dedicated cardio tracking and analytics |
| Notifications | P2 | In-app reminders, optional web push |
| PWA/offline | P0 resilient drafts / P2 full sync | Mobile installation, offline logging and synchronization |

### 4.1 Explicit exclusions

- Native iOS or Android applications.
- Apple Health, Google Health Connect, smartwatches and all wearable integrations.
- Automatic sleep detection, heart-rate imports and other sensor-based measurements.
- AI exercise form, posture or video analysis.
- Nutrition, meal logging and food database.
- Social feeds, public profiles, communities, trainer marketplace and coach-client management.
- Medical diagnosis, rehabilitation prescription and guaranteed fitness results.

## 5. Information architecture and mobile-first design

### 5.1 Navigation

The mobile shell uses five bottom tabs: **Home, Workouts, Program, Progress, Coach**. A profile/avatar entry in the header opens settings. The active workout has a persistent resume bar outside its focused logging screen. Daily check-in is reachable from Home; recovery and measurements are accessible from Home and Progress; exercise library is accessible from Workouts and Program. Desktop uses a left sidebar with the same destinations and optional direct links to secondary pages.

| Route | Screen | Mobile behavior |
|---|---|---|
| `/login`, `/register`, `/forgot-password` | Authentication | Single-column forms |
| `/onboarding` | Fitness setup | Short sequential steps; resume incomplete setup |
| `/dashboard` | Home | Prioritized vertical cards; today's workout above the fold where practical |
| `/check-in` | Daily condition | Compact inputs, optional fields and save action |
| `/workouts` | Workout history / start | Recent workouts, templates, start actions |
| `/workouts/active` | Active session | Focused full-height logging; sticky session/rest controls |
| `/workouts/:workoutId` | Workout detail | Summary, front/back muscle heatmap, sets, records, AI review |
| `/programs` | Programs | Active program, saved plans, create/generate |
| `/programs/:programId` | Program detail/editor | Week/day selectors and collapsible exercise lists |
| `/exercises` | Exercise library | Search, filter sheet, add-to-workout selection mode |
| `/exercises/:exerciseId` | Exercise detail | Instructions, muscles and performance history |
| `/calendar` | Activity calendar | Week/month view and day details |
| `/recovery` | Recovery | Readiness factors, soreness and sleep history |
| `/progress` | Analytics | Date range, strength, volume, recovery, body tabs |
| `/measurements` | Body measurements | Quick entry, trends and private photos |
| `/cardio` | Cardio history / entry | Compact duration/distance form (P2) |
| `/coach` | AI coach | Conversation with action proposal cards |
| `/notifications` | Notification center | Read/unread and settings (P2) |
| `/settings` | Profile and settings | Profile, preferences, privacy, export and account |
| `/admin/*` | Admin console | Role-gated; desktop-oriented but responsive |

### 5.2 Mobile UX requirements

- Design for a 360–430 CSS px phone viewport first; support 320 px minimum without page-level horizontal scrolling. Adapt layouts at tablet and desktop sizes.
- Use touch targets of at least 44×44 CSS px where practical, clear focus states, accessible labels and text alternatives; target WCAG 2.2 AA.
- Use numeric keyboards for weights, reps and duration. Allow decimal weights and sleep hours. Provide optional +/- controls with configurable weight increments.
- Prefill planned targets or previous successful sets as editable suggestions; never silently mark an unperformed set as completed.
- Use bottom sheets for exercise selection, filters, substitution and set details; support keyboard and screen reader operation.
- Keep primary actions within thumb reach, respect device safe areas and avoid keyboard overlap. Do not make critical actions gesture-only or hover-only.
- Keep the active workout distraction-free. Show current exercise, previous performance, target, set inputs, next exercise and rest countdown. Avoid AI chat overlays during logging.
- Support light and dark themes, system preference and manual override. Never encode recovery or set status by color alone.
- Persist drafts locally and show explicit saving, saved, offline and sync error states. Preserve input on failed requests.
- Provide loading skeletons, empty states, error recovery, retry and explicit AI-unavailable states. Never block workout logging for AI responses.
- Charts must resize, use readable axes, provide textual summaries and support tap-based inspection.
- Avoid large media downloads during sessions; lazy-load exercise demonstrations and use optimized thumbnails.
- Respect reduced-motion preferences. Do not rely on screen wake lock, audio, background execution or notifications for timer correctness.

### 5.2.1 Anatomical muscle visualization (mobile-first)

- Use a reusable, anatomically recognizable front/back SVG body map, with individually addressable muscle regions (not generic silhouettes or static screenshots). Use original or appropriately licensed artwork, verified muscle-region mappings and a versioned asset manifest.
- On phones, show a compact front/back toggle with a single large readable figure by default; allow side-by-side views when width permits. A tap opens a muscle-detail bottom sheet with name, direct sets, secondary involvement, contributing exercises and the selected period. Provide a parallel accessible muscle list with identical information.
- Exercise mode uses red for primary targets, orange for secondary targets and neutral gray for other regions. Training-load mode uses a labeled graduated intensity scale plus numeric direct-set counts; show secondary involvement separately (e.g. outline or pattern). Recovery mode has its own explicit legend and unknown state. Never conflate these three meanings.
- Workout preview shows planned muscle involvement; active workout shows actual completed sets by default, with a planned/actual toggle or comparison; completed summary displays actual training load prominently above AI review. Keep live map collapsed or accessible from a lightweight button during set entry so it does not interrupt logging.
- Provide text legends, selected-state labels, contrast in both themes and keyboard-accessible muscle selection. Use larger list targets for small anatomical regions. No network or AI call is needed to recolor the SVG from available session data.
- Weekly and custom-date maps belong on Dashboard and Progress (P1), with period comparison and a drill-down into contributing sessions. Recovery map remains P1 and must display uncertainty.

### 5.3 Low-fidelity mobile wireframes

Illustrative layout only; Vero is the selected product name, while its visual identity, colors and logo are not finalized. All displayed values are example data.

```text
 HOME                               ACTIVE WORKOUT
┌─────────────────────────┐        ┌─────────────────────────┐
│ Sat, Nov 28       (You) │        │ ‹ Push Day       24:36 │
│ Ready to train?         │        │ 2 / 6 exercises        │
│ M  T  W  T  F  S  S     │        │ ━━━━━━━──────────────  │
│ ✓  ✓  –  ✓  ✓  ○  –     │        │ Barbell Bench Press   │
│ ┌─────────────────────┐ │        │ Chest · Compound      │
│ │ TODAY'S WORKOUT     │ │        │ Target: 3 × 8–10      │
│ │ Pull Day            │ │        │ Set  Prev  kg  Rep  ✓ │
│ │ 6 exercises · 55min │ │        │  1   55×10  57.5 10 ✓ │
│ │ [ Start workout ]   │ │        │  2   55×10  57.5 10 ○ │
│ └─────────────────────┘ │        │  3   55×10  57.5 10 ○ │
│ Daily check-in    [ + ] │        │ [ + Add set ] [RPE]   │
│ Sleep: not recorded    │        │ [ Replace exercise ]  │
│ AI insight             │        │ Next: Incline Press   │
│ Weekly workouts 4/5    │        │                         │
│ Home Work Prog Stats AI │        │ Rest 01:30   +15s Skip │
└─────────────────────────┘        │ [ Finish workout ]    │
                                   └─────────────────────────┘

 DAILY CHECK-IN                     WORKOUT SUMMARY
┌─────────────────────────┐        ┌─────────────────────────┐
│ ‹ Daily check-in        │        │ Workout complete       │
│ Sleep last night        │        │ Push Day               │
│ [ 7.5 ] hours           │        │ 58 min      ~340 kcal  │
│ Quality  [ Good  ▾ ]    │        │ 5,840 kg    2 records  │
│ Energy   1 2 3 ● 5     │        │                         │
│ Fatigue  1 ● 3 4 5     │        │ Bench press            │
│ Stress   1 ● 3 4 5     │        │ 3 sets · 57.5 kg × 10 │
│ Sore muscles            │        │ Muscles trained [Map]   │
│ [Chest] [Back] [Legs]   │        │ AI workout review     │
│ Chest soreness: Mild   │        │ Review pending...      │
│ Weight (optional) [  ]  │        │                         │
│ [ Save check-in ]       │        │ [ View progress ]     │
│ [ Skip for now ]        │        │ [ Done ]              │
└─────────────────────────┘        └─────────────────────────┘
```

### 5.4 Screen hierarchy

| Screen | Primary action | Secondary actions / content |
|---|---|---|
| Home | Start/resume today's workout | Check in, view schedule, quick weight entry, insight, progress |
| Active workout | Complete set | Add set/exercise, RPE/RIR, rest timer, substitute, pause, finish |
| Workout summary | Done | Review records, AI analysis, edit, view history |
| Program | Start next session / create program | Week/day edit, reschedule, activate, AI generate |
| Exercise library | Select exercise | Search, filter, create custom, favorite, details |
| Progress | Inspect selected metric | Change date range, compare, measurements, recovery |
| Recovery | Submit/update check-in | Sleep trends, soreness, estimated readiness, review recommendation |
| Coach | Send message | Suggested prompts, preview and approve proposed actions |

## 6. Functional requirements

The following IDs identify requirement groups for implementation and testing. Priority is inherited from section 4 unless otherwise specified.

### FR-01 — Authentication, onboarding and profile

- Register, sign in, sign out, verify email where enabled and reset password through expiring single-use tokens.
- Onboarding collects age or date of birth, optional gender/sex-related input when a formula requires it, height, weight, goal, training experience, preferred duration, training days and equipment access.
- Supported goals: muscle gain, fat loss, body recomposition, strength and general fitness. Users may specify measurable target weight, strength or body measurements and an optional target date.
- Configure preferred split, exercises to avoid, self-reported physical limitations, preferred units (kg/lb, cm/in), timezone and optional reminders.
- Support multiple personal gym/equipment profiles and an active gym context. Gym profiles are user-defined, not public venue listings.
- Users can skip optional inputs and generate a program later. If data is insufficient for calculations, explain the missing inputs rather than guessing.
- Profile changes affect future recommendations; historical sessions retain relevant snapshots.

**Acceptance:** Users can complete onboarding without an AI provider, edit preferences, and cannot access another user's profile or workouts. Unit changes alter display, not stored measurements or historical meaning.

### FR-02 — Dashboard

- Display today's scheduled workout/rest day, active session resume action and ability to start an unscheduled workout.
- Show week-to-date completed/scheduled sessions, upcoming workouts, estimated workout calories, recent records and goal progress.
- Show latest check-in status, recovery summary when available and quick body-weight entry.
- Show cached AI daily insight when available (P1), with generation date and a refresh/request option; opening Home does not automatically trigger an LLM call.
- New users see onboarding guidance and actions rather than empty charts. Missing estimates are labeled unavailable, not zero.

**Acceptance:** From Home a user can start a scheduled session within two taps, resume an interrupted session and reach check-in. Rest days are clearly marked and not treated as failures.

### FR-03 — Exercise library

- Search by exercise name, aliases and keywords; filter by primary/secondary muscles, equipment, movement pattern and exercise type.
- Display name, description, instructions, technique cues, equipment, movement pattern, difficulty, muscle mapping and optional licensed demonstration media.
- Support barbell, dumbbell, cable, machine, bodyweight, assisted, cardio, mobility and time-based exercises.
- Users can create, edit, favorite and archive private custom exercises. Global catalog entries are managed by admins.
- Exercise detail shows personal exercise history and records. Substitution search filters by target muscles, movement pattern and available equipment.
- Deactivated catalog entries remain readable in historical workouts; prevent new selection unless explicitly allowed.
- Seed initial catalog with licensed/original content and verified mappings. Do not scrape copyrighted demonstrations without permission.

**Acceptance:** A user can filter by chest and dumbbell, add an eligible exercise to a workout, and retain past logs after an exercise is archived.

### FR-04 — Workout tracking

- Start from a scheduled program occurrence, reusable template, duplicated historical workout or empty session.
- One active or paused strength workout per user by default; attempting another prompts resume or discard. Duplicates/retries must not create extra sessions.
- Copy planned exercise targets into a session snapshot. Support add/remove/reorder/replace exercise during session without changing the underlying program automatically.
- Track completed sets individually: weight, reps, duration where relevant, RPE or RIR, set type, notes, completion timestamp and optional rest duration.
- Set types: warm-up, working, drop and failure; support superset grouping. RPE/RIR are optional; when both supplied, flag obvious inconsistency rather than silently overwriting.
- Define exercise-specific load semantics (total barbell weight, per-dumbbell weight, added bodyweight resistance, machine assistance, duration-only). Show units and label clearly.
- Display previous comparable performance, target range and optionally suggested next load. Allow add/edit/remove set; a set counts only when marked complete.
- Start rest countdown after set completion; support configurable default, extend, skip, restart and mute. Compute countdown from an end timestamp to handle hidden tabs and reloads.
- Track start, pause, resume, finish timestamps and elapsed active duration; rest intervals inside the session count as session time, explicit pauses do not.
- Autosave online with local draft recovery. Full offline synchronization is P2; see section 12.
- Finish session only through explicit user action. Permit partial completion with warning and exclude unfinished sets from metrics. Discard requires confirmation.
- Show session summary: completed exercises/sets, duration, volume, estimated calories, personal records, notes and AI review status.
- Allow editing or deleting completed workouts, duplicate as a new draft, and recalculate affected metrics, personal records and recommendations. Historical modifications must not rewrite earlier program targets.

**Acceptance:** Log 3 completed sets, reload mid-session and recover them; a repeated completion request does not double count a set. Finishing returns deterministic metrics even if AI fails. Editing a historical record recomputes dependent records.

### FR-04A — Anatomical muscle visualization (P0 core / P1 advanced)

| Feature | Priority | Requirement |
|---|---|---|
| Exercise anatomy | P0 | Highlight primary and secondary target muscles on front/back anatomy. |
| Planned workout map | P0 | Aggregate planned working sets by muscle before training; clearly label as planned. |
| Live workout map | P0 | Recompute actual direct and secondary set counts after completion, undo, edit, deletion or substitution. Uncompleted exercises never count toward actual training. |
| Completed workout map | P0 | Display actual muscle distribution in the summary and historical session detail. |
| Muscle detail | P0 | Tap a region or select its accessible list item to inspect counts and contributing exercises. |
| Weekly/date-range maps | P1 | Aggregate completed sessions in the user's timezone, with date filters and consistent legends. |
| Period comparison | P1 | Compare two ranges using a shared scale and numeric set-count differences. |
| Interactive exercise discovery | P1 | Select a muscle to find eligible exercises targeting that region. |
| Recovery map | P1 | Separate estimated recovery view with readiness state and missing-data labels (FR-07). |
| AI muscle balance insight | P1 | Explain training distribution in light of goals and evidence; propose changes for user approval. |

**Anatomy coverage:** At minimum map chest, front/side/rear deltoids, biceps, triceps, forearms, upper back/trapezius, lats, spinal erectors, abdominals, obliques, glutes, quadriceps, hamstrings and calves; support finer subdivisions through the taxonomy. Maintain stable IDs independent of display names and SVG coordinates. Bilateral exercises highlight both sides; do not infer side-specific performance from logs without explicit laterality data.

**Acceptance:** A bench press shows chest as primary and mapped supporting muscles separately. After three completed working sets, its primary targets show three direct sets, secondary targets show three secondary involvements, and planned but incomplete sets contribute zero actual sets. Undoing one set updates counts to two. Substituting an unperformed exercise updates planned targets without altering completed history. A completed workout's map remains reproducible after catalog mapping edits. Zero recorded sets show neutral regions; unknown mappings show an explicit incomplete-coverage indicator. Front/back toggle, tap detail, accessible list and legends work at 360 px and in both themes. Maps remain functional without AI.

### FR-05 — Training programs and templates

- Create manual or AI-generated programs; support full body, upper/lower, push/pull/legs, bro split, strength, hypertrophy and custom splits.
- Configure duration, weeks, days, rest days, exercises, exercise order, sets, rep ranges, load targets, RPE/RIR targets and rest periods.
- Allow repeating weekly patterns, week-specific changes, deload weeks and user-created workout templates. Admins manage starter templates.
- Activate one program at a time by default; support draft, active, completed and archived states. Creating a draft does not replace the active program.
- Generate dated scheduled workout occurrences in user's timezone. Program editing supports future-only revisions; completed occurrences and workout snapshots are immutable with respect to later plan changes.
- Allow reschedule, skip, duplicate, deactivate, archive and inspect previous programs. Do not silently stack missed sessions or overload the next training day.
- Compare prescribed versus completed sets, rep ranges, duration and load. Explicitly mark ad hoc sessions as not linked to a scheduled occurrence unless the user links them.
- AI adaptation proposes versioned future changes and displays before/after details for user approval.

**Acceptance:** An approved program revision updates future sessions only. A completed session remains linked to its original plan revision. Rescheduling does not duplicate calendar occurrences.

### FR-06 — Manual daily check-in

- Optional daily entry, available on workout and rest days. Users can start a workout without checking in.
- Record sleep duration in hours (decimal allowed), sleep quality, energy, fatigue, stress, motivation, muscle soreness by group and severity, optional body weight and notes.
- Suggested scales: quality 1–5; energy, fatigue, stress and motivation 1–5 with endpoint labels; soreness none/mild/moderate/severe (0–3). Use explicit null for unknown or skipped fields.
- Sleep refers to the main sleep period ending on the selected local date. Allow 0–24 hours and confirm unusual values; no automatic health/mobile data imports.
- One check-in per user per local date, editable; allow backdating. Weight entry from check-in uses the same canonical measurement flow, not a duplicate independent weight record.
- Show recent check-ins, sleep duration/quality trends and optional reminders (P2).

**Acceptance:** A user can record only 7.5 hours of sleep and save; missing soreness does not mean no soreness. Updating a check-in recalculates affected readiness estimates without requiring AI.

### FR-07 — Recovery management (P1)

- Estimate general readiness and muscle-specific recovery using recorded sleep, quality, fatigue, energy, stress, soreness, elapsed time since training, recent working sets, intensity and performance trends.
- Display qualitative states (e.g., ready, recovering, high fatigue, insufficient data) and optional 0–100 heuristic score with factor explanations, data completeness and timestamp.
- Show a front/back muscle map, recent training load, soreness history, sleep trends and muscle distribution. All labels have accessible textual alternatives.
- Suggest rest, lower load/volume, or alternative muscle groups when appropriate; user can decline. Never represent the score as a medical or direct physiological measurement.
- Distinguish muscle soreness from sharp pain or injury. On reported pain/injury, avoid automatic progression, show conservative guidance and recommend appropriate professional evaluation when warranted.
- Missing or stale data lowers confidence and can suppress scores. Do not invent sleep or a precise recovery time.

**Acceptance:** The UI explains why readiness changed, handles missing check-ins, and does not imply a score guarantees safe exercise. A recovery suggestion never changes a program without approval.

### FR-08 — Fitness calculation engine

- Calculate estimated calories burned, total/per-exercise load volume, weekly sets and estimated muscle-group allocation, estimated one-rep max, relative strength, frequency, intensity, adherence and personal records.
- Calculate BMI, BMR and TDEE only when sufficient relevant inputs are provided; display their limitations. TDEE is an estimate, not an extra source of workout calories to add blindly.
- Calculate metrics synchronously from validated session data; use background recomputation when edits affect long historical ranges.
- Store calculation algorithm version, relevant input snapshot and estimate provenance for reproducible history.
- See detailed rules in section 9.

**Acceptance:** Identical inputs and algorithm versions yield identical metrics; warm-up and incomplete set inclusion rules are explicit; no LLM is required.

### FR-09 — AI workout assistant (P1)

- Generate individual workouts and multi-week programs from goals, experience, schedule, equipment, limitations and relevant history.
- Suggest target loads/rep ranges, progressive overload, warm-up sets, rest periods, exercise alternatives, shorter sessions and schedule adjustments.
- Detect possible plateaus using deterministic signals and have AI explain options; propose deload plans or goal-based modifications when appropriate.
- Generate alternative exercises only from permitted catalog/user-owned IDs, considering movement pattern, target muscles, equipment and limitations.
- For inexperienced users or insufficient history, use conservative rep/intensity guidance and avoid unsupported exact working weights.
- Present actionable suggestions with reason, evidence window, before/after changes and accept/edit/reject controls.
- Validate generated output server-side; see section 10 for lifecycle and safety.

**Acceptance:** AI cannot introduce an unknown exercise ID, change completed history or silently overwrite a program. A generated draft remains inactive until the user accepts it.

### FR-10 — AI personal coach (P1)

- Conversational coach grounded in user-approved access to the user's profile, training history, check-ins, programs and calculated metrics.
- Suggested prompts: what should I train today, how has my bench press progressed, why am I plateauing, suggest a 30-minute workout, replace this exercise.
- Provide workout review after completion, weekly report and optional monthly report, including strengths, trends, recovery observations and next steps.
- Support natural-language logging (e.g., “bench press 60 kg, 3×10”). Parse into a proposed set list; ask for ambiguous exercise, unit or load semantics; show editable preview before saving.
- Store conversation history, recommendations and user decisions; allow deleting conversations. Coach must state when information is absent or outdated.
- AI responses should distinguish factual recorded metrics, estimates and possible explanations. No diagnosis, medical prescription, unsupported claims or autonomous changes.

**Acceptance:** Coach references only authorized data; logs are not saved until confirmed; failed or invalid AI responses show retry/fallback while the tracker remains available.

### FR-11 — Progress analytics

- Strength: max comparable load, rep records, estimated 1RM, weight/repetition trends and relative strength.
- Training: completed working sets, volume, frequency, duration, RPE/RIR, muscle-group distribution and estimated workout calories.
- Compare workouts and periods (week/month/year/custom range). Show gaps and incomplete data; avoid false comparisons between different exercise variants or load semantics.
- Personal records dashboard with record type, date, exercise and original set/session link.
- Goal progress and adherence; show scheduled rest days neutrally and avoid rewarding excessive consecutive training days.
- Basic exercise history, workout metrics and records are P0; advanced comparisons and muscle analytics are P1.

**Acceptance:** Date ranges honor user timezone, edits update charts, empty data shows a helpful state, and chart figures match the underlying workout records.

### FR-12 — Body measurements (P1)

- Track weight, manually measured/estimated body fat, waist, chest, shoulders, arms, forearms, hips, thighs and calves, with dates and units.
- Track goal targets, history and trends. Distinguish measured from self-estimated body fat; do not infer body fat from photos.
- Upload private progress photos with optional date and category (front/side/back); compare selected photos side by side. No AI photo analysis.
- Allow deletion and export; store media privately, validate image type/size, strip metadata where practical and use authorized short-lived download links.

**Acceptance:** Check-in weight and measurement weight resolve to one canonical daily weight entry unless explicitly supporting multiple timed observations later. Another user cannot access private photos by guessing a URL.

### FR-13 — Cardio tracking (P2)

- Manually record activity type, duration, distance, intensity, speed/pace, optional treadmill incline and notes; no device sensors or GPS integration required.
- Support standalone cardio or cardio exercise within a mixed workout. Calculate speed/pace from entered duration/distance and estimate calories with appropriate activity categories.
- Display activity history, distance, duration, endurance trends and estimated calories. Prevent double counting a cardio segment in a mixed workout.

**Acceptance:** A manual running session produces consistent pace, distance and calorie estimates; missing distance does not prevent duration-based logging.

### FR-14 — Calendar and activity history

- Show scheduled, completed, partial, skipped, missed and rest-day statuses, plus unscheduled workouts and check-ins.
- Provide week/month navigation, day detail, activity timeline, yearly heatmap (P1), history search/filter and linked workout detail.
- Show streaks as consecutive periods meeting a training goal, not necessarily consecutive exercise days.
- Missed occurrences are determined by local scheduled date and status; rescheduling preserves historical event information.

**Acceptance:** Completing a linked workout changes its occurrence status once; an unscheduled session does not incorrectly fulfill a specific planned workout.

### FR-15 — Notifications (P2)

- In-app notification center for workout/check-in/measurement reminders, records, weekly reports, recovery suggestions and new AI recommendations.
- Configure frequency, time, timezone, quiet hours, channel and per-type opt-out. Web push is optional and requires browser support and permission.
- Deduplicate notifications per event and avoid exposing sensitive health details in lock-screen messages by default.
- In-app notifications remain available without push permission. No assumption of reliable browser background execution.

**Acceptance:** Disabling a notification type prevents new notifications of that type; timezone changes update future reminder schedules.

### FR-16 — Web application, privacy and offline capabilities

- Responsive browser support; PWA manifest, icons and installability on compatible browsers (P2 complete experience).
- P0: preserve interrupted drafts locally and recover failed network writes. Do not show an unacknowledged write as server-saved.
- P2: cache app shell and selected exercise/program data, support offline workout and set logging, and synchronize with conflict handling (section 12).
- Light/dark mode, unit settings, CSV/JSON export of user-owned data, account deletion and privacy controls.
- Data export excludes internal secrets, other users and inaccessible administrative data. Photos can be included via a separately authorized export mechanism.

**Acceptance:** Mobile layout and recovery of draft inputs work without AI; account deletion revokes sessions and initiates documented data deletion, including media.

### FR-17 — Admin console

- P0: admin authentication/authorization, user status management, exercise catalog, muscles, equipment, starter programs, media and audit log for changes.
- P1: MET and fitness-rule version management, AI provider/model selection, prompt versioning, usage quotas, token/cost dashboards, asynchronous job monitoring and application analytics.
- Use least-privilege roles. Ordinary admins must not browse private progress photos, check-ins or coaching conversations by default.
- Provider secrets are managed through secured deployment configuration or secret storage; UI exposes only safe status/metadata and never plaintext keys.
- Audit changes to roles, configuration, catalog and privileged actions with actor, timestamp and target. Avoid sensitive content in audit payloads.

**Acceptance:** Normal users cannot access admin endpoints. Published rule/prompt changes retain versions; disabling an exercise preserves historical workout data.

## 7. End-to-end user journeys

### 7.1 First-time setup

```mermaid
flowchart TD
    A[Register and sign in] --> B[Complete fitness profile]
    B --> C[Set goals and training availability]
    C --> D[Choose equipment and limitations]
    D --> E{Create a program?}
    E -->|Manual| F[Build or select template]
    E -->|AI| G[Generate validated draft]
    E -->|Later| H[Dashboard without active program]
    F --> I[Review and activate]
    G --> I
    I --> J[Create scheduled occurrences]
    J --> H
```

1. User creates an account and completes or skips optional onboarding fields.
2. User may select a starter template, create a manual program, or request AI generation.
3. For AI generation, the backend creates a job, retrieves relevant profile/catalog context and returns a validated draft.
4. User reviews exercises, schedule, set targets and AI rationale; may edit before activation.
5. Activation creates a versioned program and scheduled occurrences. Dashboard shows today's plan in local time.
6. If no program is active, user can start an empty workout, create a program later or browse the library.

### 7.2 Daily training journey

```mermaid
flowchart TD
    A[Open dashboard] --> B{Check in?}
    B -->|Yes| C[Save manually reported sleep and condition]
    B -->|Skip| D[View scheduled workout]
    C --> E[Calculate readiness and relevant signals]
    E --> D
    D --> F{Request adjustment?}
    F -->|Yes| G[AI proposes a session adjustment]
    G --> H[Review accept edit or reject]
    H --> I[Start session with snapshot]
    F -->|No| I
    I --> J[Log completed sets and rest periods]
    J --> K{Continue?}
    K -->|Yes| J
    K -->|Pause| L[Persist paused session]
    L --> J
    K -->|Finish| M[Finalize workout and deterministic metrics]
    M --> N[Show workout summary]
    M --> O[Queue optional AI review]
    O --> P[Save review and recommendations]
    P --> Q[User may apply future adjustments]
    Q --> A
```

- On a rest day, dashboard displays rest and optional check-in; user may explicitly start an ad hoc workout.
- Starting copies planned targets to an actual workout draft. If a pre-session recommendation is accepted for today only, apply it to the snapshot, not the whole program.
- During training, each completed set persists independently and recalculates local display metrics; authoritative totals are derived from server-accepted sets.
- On finish, Go finalizes the session, updates its linked occurrence, calculates metrics and records, and records a review job if AI is enabled. The summary returns immediately without waiting for AI.
- A later AI review can suggest a change to the next session or future program. It cannot silently execute it.

### 7.3 Mid-session substitution

1. User taps Replace exercise.
2. Backend filters eligible exercises by movement pattern, muscle groups, equipment, limitations and ownership.
3. Optional AI ranks candidates and explains differences; normal search works without AI.
4. User selects replacement. If original exercise already has completed sets, preserve it and add the replacement as a new session exercise; do not relabel old sets.
5. User confirms target adjustments and continues. Original program remains unchanged unless separately revised.

### 7.4 Missed workout and adaptation

A scheduled occurrence not completed by the end of its local day may become missed. The user can mark it skipped, reschedule it, or request a revised week. The system checks remaining days, muscle recovery and program constraints, then proposes changes. Approval creates a future schedule/program revision; past missed occurrences remain visible for accurate adherence tracking. No forced catch-up sessions.

### 7.5 AI conversational logging

User: “I did dumbbell bench press 20 kg, 3 sets of 10.”

The coach resolves the exercise and asks whether 20 kg is per dumbbell or total if unclear. It produces a draft containing three sets with the confirmed load convention. The user can edit, select the active workout or create a new one, and confirm. The normal workout API validates and persists the sets with idempotency keys. The coach confirms only after the write succeeds.

### 7.6 Weekly review

At the end of the user's training week, the backend calculates scheduled/completed sessions, comparable strength trends, working sets per muscle, recovery data completeness and estimated calories. If weekly AI reports are enabled, a background job generates a review from the summary. Users receive it in Coach and Progress and may accept a proposal to adjust next week's plan. A report with insufficient history explicitly says so.

## 8. Domain lifecycle and business rules

| Entity | States | Rules |
|---|---|---|
| Workout | `active`, `paused`, `completed`, `discarded` | Active ↔ paused; active/paused → completed or discarded. Completed sessions can be edited through revision-aware endpoints, not reopened silently. |
| Set | `planned`, `completed` | Planned sets excluded from metrics; completed sets require applicable values and timestamp. Deletion or undo recomputes metrics. |
| Program | `draft`, `active`, `completed`, `archived` | Only one active program per user; activation transactional; draft cannot silently replace active program. |
| Scheduled occurrence | `scheduled`, `in_progress`, `completed`, `partial`, `missed`, `skipped`, `rescheduled`, `cancelled` | A linked session starts/updates occurrence; rest days represented separately; rescheduling records old occurrence and replacement link. |
| AI job | `queued`, `running`, `succeeded`, `failed`, `cancelled` | Bounded retry for transient errors; user-visible pending/error states; duplicate event protection. |
| AI recommendation | `pending`, `accepted`, `modified`, `rejected`, `expired`, `superseded` | Apply accepted/modified changes atomically after validating target version; stale proposals require regeneration or rebase. |
| Media upload | `pending`, `ready`, `failed`, `deleted` | Private access, validation and cleanup; failed uploads never exposed as ready. |

Additional invariants:

- All actual workouts belong to exactly one user. A planned occurrence is optional; a linked occurrence has at most one non-discarded session by default.
- Store timestamps as UTC instants (`timestamptz`) and user-local date fields explicitly for calendar semantics. User timezone is an IANA timezone (e.g. Asia/Jakarta); changing it must not silently shift historical date assignments.
- Normalize weights to kilograms, distances to meters, duration to seconds and lengths to centimeters using decimal precision where appropriate. Preserve load convention and original units when relevant.
- Keep scheduled exercise targets, actual set performance and AI recommendations separate. Never derive history from current mutable program values.
- Every state-changing operation checks ownership, state, optimistic version where appropriate and idempotency.
- Program and workout edits invalidate or mark affected AI outputs stale. Do not present outdated analysis as current.

## 9. Fitness calculation rules

All numeric calculations live in the Go fitness engine, with unit tests and versioned configuration. Initial rules are engineering proposals requiring validation against appropriate exercise-science references before release; they are not clinically validated models.

### 9.1 Estimated calories burned

Use a MET-based estimate for session/activity duration:

```text
Gross kcal = MET × 3.5 × body_weight_kg / 200 × duration_minutes
Net active kcal = max(0, MET − 1) × 3.5 × body_weight_kg / 200 × duration_minutes
```

- Display net active kcal as the default workout calories, and optionally gross kcal in details; label which is used. Weekly totals must use consistent semantics.
- Use versioned MET categories sourced from a recognized activity compendium and selected by activity type and intensity. Initial implementation supports user-selected perceived session intensity; default categories must be visible and editable.
- Resistance sessions use a session-appropriate MET estimate across active session duration, including between-set rests. Do not apply vigorous lifting MET to each set and also to the same elapsed session.
- For mixed sessions, use non-overlapping activity segments when available; otherwise apply an appropriate session-level estimate, not both. Exclude explicit pauses.
- Use body weight at workout date (snapshot of latest applicable measurement or profile input); show unavailable when no weight/duration is known. Preserve formula version and inputs.
- Example: 70 kg, 60 minutes, 3.5 MET → approximately 257 gross kcal and 184 net active kcal. This is a rough estimate, not a measurement or nutrition prescription.

### 9.2 Training volume and muscle workload

```text
External-load volume = sum(completed comparable reps × effective external load kg)
```

- Define each exercise load convention explicitly. For two dumbbells logged per implement, effective external load is twice the entered weight when both are lifted together. For unilateral movements, record whether reps are per side and apply the correct multiplier only once.
- Separate warm-up volume from working volume; include completed working/drop/failure sets in working metrics. Superset grouping does not change individual set counts.
- Do not assign arbitrary external-load tonnage to bodyweight, assisted or duration-only movements. Track their reps, assistance, duration or exercise-specific progression separately.
- Count primary muscle working sets as direct sets; show secondary muscle involvement separately. Any weighted allocation of sets or volume must be labeled an estimate and versioned, not presented as measured muscle stimulus.
- Muscle map aggregation: for each eligible completed working set (including qualifying drop/failure sets according to the set-count policy), add one direct count to each distinct mapped primary muscle and one secondary count to each distinct mapped secondary muscle. Exclude warm-ups, incomplete sets and unmapped muscles; report mapping coverage. Per-muscle counts overlap and must not be summed to infer total session sets. Planned maps use target working sets instead. Never present these as EMG measurements, hypertrophy predictions or exact muscle activation percentages.
- Initial training-map display bands (configurable/versioned, not physiological thresholds): 0 direct sets = neutral; 1–3 = low; 4–6 = medium; 7+ = high for a single session. For period views use an explicitly labeled period scale, shared across compared periods. Show exact counts, secondary involvement and contributors regardless of color. Use canonical Go aggregation and the same tested rules for optimistic local previews; reconcile with authoritative server results.
- Avoid comparing total tonnage across different exercise types as a direct measure of hypertrophy or strength.

### 9.3 Estimated strength and personal records

- Epley estimate: `e1RM = load × (1 + reps / 30)` for supported comparable external-load sets; use actual load for a one-rep set. Default estimation range 2–10 reps; outside range show unavailable or explicitly low confidence.
- Relative strength = comparable estimated 1RM divided by body weight when known.
- Record types include max comparable load, max reps at a specified load, max comparable set volume and estimated 1RM. Only qualifying completed sets count; avoid mixing load conventions or variants.
- Historical edits recompute records chronologically and remove invalid records. Record notifications are deduplicated.

### 9.4 Progressive overload and plateau signals

Use a conservative double-progression starting rule, configurable per program/exercise:

| Recent comparable performance | Suggested next action |
|---|---|
| All working sets reach top of target rep range with acceptable effort and form | Consider smallest available load increase; return to lower end of rep range |
| Within target range but high effort | Maintain load and rep targets |
| Repeatedly below target or unexpectedly difficult | Maintain or reduce load/volume; review rest, recovery and technique |
| Several comparable sessions without progress | Flag possible plateau; assess adherence and recovery before recommending changes |
| Pain/injury reported, unusual fatigue or insufficient history | Suppress automatic load increase; use conservative guidance |

Use recent comparable sessions (initial proposal: 2–3 for progression and at least 3–4 for plateau signals), user-selected target effort and available weight increments. Do not force weekly increases or use a single poor session as proof of regression. AI can explain and propose alternatives, but the engine provides the underlying signal.

### 9.5 Recovery/readiness

Initial heuristic design: general readiness derives from sleep, perceived energy/fatigue/stress, soreness and recent workload/performance; muscle recovery considers elapsed time, direct working sets, intensity and muscle-specific soreness. Version weights and normalization thresholds in configuration. Prefer qualitative states until scores are sufficiently validated. If using a score, document factor contributions, data completeness, thresholds and stale-data handling; exclude missing inputs rather than treating them as normal. Do not issue precise physiological claims. Never use a high score to override pain or injury reports.

### 9.6 Other metrics

- Adherence = completed scheduled training occurrences / eligible scheduled training occurrences over selected period; explicitly show partial/skipped/missed counts and exclude rest days and future sessions. Rescheduled occurrences counted once.
- Frequency = completed workouts or distinct training days per period; muscle frequency = days with qualifying direct sets.
- BMI = kg / m². BMR: use a documented validated population formula only when required demographic inputs exist, otherwise omit. TDEE = BMR × selected activity factor; distinguish from recorded workout calories and avoid double counting. These are population estimates, not personalized clinical recommendations.
- Cardio pace = duration / distance, speed = distance / duration; require positive denominator and normalize units.

## 10. AI architecture and behavior

### 10.1 Execution boundaries

| Trigger | Deterministic Go engine | AI operation |
|---|---|---|
| Onboarding complete | Save profile, validate inputs | Generate draft only on request |
| Daily check-in saved | Calculate readiness/signal updates | Optional recommendation on request or configured cadence |
| Dashboard opened | Fetch cached insight and plan | No automatic per-page LLM request |
| Set completed | Persist, update metrics/rest timer | None |
| Workout finished | Finalize, calculate metrics, records | Optional queued workout review |
| Exercise substitution | Filter eligible catalog | Optional rank/explain |
| Program adjustment requested | Validate constraints and existing version | Generate proposal |
| Week completed | Aggregate weekly metrics | Optional scheduled weekly review |
| Coach message | Retrieve authorized context | Generate response or action proposal |

### 10.2 Context construction

Backend builds a bounded context containing relevant profile/goals, equipment, restrictions, current plan revision, recent comparable sets, period aggregates, check-in and readiness data, and calculation timestamps. Query relevant exercises and statistics from PostgreSQL rather than sending the entire user's history. Redact unnecessary personal information. Use summaries for long conversations; distinguish user-supplied text and retrieved data from system instructions.

No vector database or multi-agent orchestration is required initially. SQL-backed retrieval and a single provider abstraction are sufficient. Reassess only if measured retrieval quality requires additional complexity.

### 10.3 Structured output contract

Example proposal (illustrative):

```json
{
  "type": "progression_adjustment",
  "target": {"program_id": "uuid", "version": 3, "exercise_id": "uuid"},
  "changes": {"target_weight_kg": 57.5, "rep_min": 8, "rep_max": 10},
  "reason": "All comparable sets reached the upper target range with moderate effort.",
  "evidence": {"workout_ids": ["uuid"], "data_as_of": "2026-11-28T02:00:00Z"},
  "limitations": ["Self-reported effort; exercise form not independently assessed."],
  "requires_confirmation": true
}
```

Use typed Go request/response structs and schema validation. Enforce supported proposal types, valid IDs and ownership, sane ranges, allowed equipment, set/rep/load semantics, restrictions, future-only changes and expected target version. Treat model output as untrusted. Invalid output triggers bounded correction/retry or safe fallback; never directly execute model-generated SQL, HTTP requests or arbitrary code.

### 10.4 Recommendation application flow

1. Authenticate user and authorize source data.
2. Build bounded context and store request/job metadata, input revision and prompt/model version.
3. Call provider with timeout, retry policy and structured output requirement where supported.
4. Validate response and store proposal as pending with data freshness and rationale.
5. Display preview, evidence, limitations and accept/edit/reject actions.
6. On acceptance/modification, revalidate against current state and expected version; apply through normal domain service transaction.
7. Persist decision/audit metadata and return result. Stale data or conflicting edits require review, not a blind overwrite.

### 10.5 Safety, privacy and cost

- AI is a training assistant, not a clinician. It must not diagnose injuries, prescribe rehabilitation or claim a workout is risk-free. When users report alarming symptoms, recommend stopping exercise and seeking appropriate medical help.
- Treat exercise names, notes and conversation text as untrusted data; restrict tools to authenticated read scopes and explicit proposals. No cross-user retrieval, unrestricted queries or direct writes.
- Obtain appropriate notice/consent for AI processing; disclose provider data handling. Avoid sending progress photos, names, email addresses or unrelated sensitive details. Support disabling AI and deleting conversations.
- Use provider adapter interfaces; model/provider are deployment configuration, not fixed requirements. Choose based on measured output validity, latency, cost and privacy terms.
- Apply per-user quotas, token limits, context budgets, concurrency limits, timeouts, deduplicated jobs and caching keyed by relevant data/model/prompt version. Never cache private output across users.
- Log model, prompt version, token usage, duration, outcome and estimated cost; do not log raw sensitive prompts by default.
- Evaluate with representative onboarding, plateau, pain, missing data, unsupported equipment, stale version and prompt-injection cases before release.

## 11. Technical architecture

### 11.1 Stack

| Layer | Proposed technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| Frontend state | TanStack Query for server state; Zustand for limited client/session UI state |
| Charts | Recharts |
| Backend | Go, Chi router, standard `net/http` |
| Database | PostgreSQL, pgx driver/pool, sqlc query generation |
| Migrations | Goose |
| API contract | OpenAPI; generated or checked TypeScript client/types |
| Background processing | River using PostgreSQL; separate worker process from same Go codebase |
| Authentication | First-party session cookies, secure password hashing (Argon2id), email service if verification/reset enabled |
| AI | Provider-agnostic Go client interface, configured model(s) |
| Browser persistence | IndexedDB for drafts/outbox, service worker for PWA caching |
| Media | Private S3-compatible object storage |
| Infrastructure | Docker, Docker Compose for local development, Nginx or equivalent HTTPS reverse proxy |
| Testing | Go testing, Testcontainers, Vitest, React Testing Library, Playwright |

Versions and vendors are intentionally not pinned in this PRD; validate compatibility and choose supported releases at implementation time.

### 11.2 System diagram

```mermaid
flowchart TD
    WEB[React responsive web app / PWA] -->|HTTPS REST| API[Go Chi API]
    WEB --- IDB[IndexedDB draft and optional outbox]
    API --> AUTH[Auth and authorization]
    API --> DOMAIN[Domain modules]
    DOMAIN --> FITNESS[Deterministic fitness engine]
    DOMAIN --> DB[(PostgreSQL)]
    DOMAIN --> JOB[River job queue]
    JOB --> WORKER[Go worker]
    WORKER --> CONTEXT[Authorized context builder and AI validator]
    CONTEXT --> DB
    CONTEXT --> LLM[Configured LLM provider]
    DOMAIN --> MEDIA[Private object storage]
    WORKER --> DB
```

Use a modular monolith with explicit domain boundaries. API and worker can scale independently; no separate microservices, Redis or message broker required initially. Domain services own business rules and transactions; SQL queries are written explicitly and generated with sqlc. Shared fitness calculations should be pure functions where possible.

### 11.3 Monorepo

```text
vero/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/             # routes, providers, app shell
│   │   │   ├── features/        # workout, program, progress, recovery, coach
│   │   │   ├── components/      # shared UI
│   │   │   ├── lib/             # API client, storage, utilities
│   │   │   └── styles/
│   │   ├── public/
│   │   ├── package.json
│   │   └── Dockerfile
│   └── api/
│       ├── cmd/
│       │   ├── api/
│       │   └── worker/
│       ├── internal/
│       │   ├── auth/
│       │   ├── user/
│       │   ├── exercise/
│       │   ├── workout/
│       │   ├── program/
│       │   ├── recovery/
│       │   ├── progress/
│       │   ├── measurement/
│       │   ├── cardio/
│       │   ├── calendar/
│       │   ├── coach/
│       │   ├── fitness/
│       │   ├── ai/
│       │   ├── notification/
│       │   ├── admin/
│       │   └── platform/        # config, db, http, jobs, storage
│       ├── migrations/
│       ├── queries/
│       ├── sqlc.yaml
│       ├── go.mod
│       ├── go.sum
│       └── Dockerfile
├── contracts/openapi.yaml
├── docs/PRD.md
├── infrastructure/
├── .github/workflows/
├── docker-compose.yml
├── Makefile
├── AGENTS.md
└── README.md
```

A single Git repository keeps contract changes atomic. Frontend/backend retain independent dependencies, CI tests, build artifacts and deployments. No requirement for Nx or Turborepo. Use path-aware CI with shared contract changes triggering both applications.

### 11.4 Development conventions

- Database tables plural; columns snake_case; JSON API uses consistent camelCase; Go identifiers use idiomatic Go naming and exported identifiers use PascalCase.
- Resource-based endpoints, e.g. `/api/v1/workouts/{workoutId}/exercises/{exerciseId}/sets`.
- Handlers parse/authenticate and map errors; services implement domain operations; repository/query layer handles SQL. Keep interfaces at actual substitution/testing boundaries, not for every simple function.
- Centralize structured error responses and request IDs. Never leak secrets or raw DB errors.
- Migrations are reviewed, versioned and tested on clean and populated databases. Use backward-compatible rollout steps for independent FE/BE deployments.
- Do not hardcode credentials, environment-specific URLs, user IDs, model API keys or fitness rule values without configuration/versioning.

## 12. Database and data persistence

### 12.1 Logical schema

All user-owned entities include ownership (directly or through an enforced parent relationship), timestamps and appropriate foreign keys. UUIDs are recommended for client-generated offline identifiers. This is a logical schema, not a finalized migration specification.

| Table | Key fields / relationships |
|---|---|
| `users` | id, normalized_email, password_hash, role, status, created_at |
| `user_sessions` | id, user_id, token_hash, expires_at, revoked_at |
| `user_profiles` | user_id, display_name, birth_date/age_input, optional formula inputs, height_cm, timezone |
| `user_goals` | id, user_id, type, target_value, unit, target_date, status |
| `user_preferences` | user_id, preferred_units, theme, duration, training_days, split, AI_enabled |
| `user_limitations` | id, user_id, type, notes, active |
| `gyms` | id, user_id, name, active flag |
| `gym_equipment` | gym_id, equipment_id, optional available increments |
| `muscle_groups` | id, name, parent_id, body_map_key |
| `equipment` | id, name, status |
| `exercises` | id, owner_user_id nullable for global catalog, name, type, movement_pattern, load_convention, instructions, status |
| `exercise_aliases` | exercise_id, alias |
| `exercise_muscles` | exercise_id, muscle_group_id, role (primary/secondary) |
| `exercise_equipment` | exercise_id, equipment_id |
| `exercise_media` | exercise_id, object/source reference, license metadata |
| `favorite_exercises` | user_id, exercise_id |
| `workout_templates` | id, owner_user_id nullable for system template, name, status |
| `workout_template_exercises` | template_id, exercise_id, order, target_sets, target_reps/range, rest, load targets |
| `programs` | id, user_id, name, goal, status, active_version_id |
| `program_versions` | id, program_id, version, duration_weeks, effective_from, created_by |
| `program_weeks` | id, program_version_id, week_number, deload flag |
| `program_days` | id, program_week_id, day_index, name, is_rest_day |
| `program_exercises` | id, program_day_id, exercise_id, order, target_sets, rep_min/max, load, RPE/RIR, rest_seconds |
| `scheduled_workouts` | id, user_id, program_day_id, local_date, timezone, status, replaces_id |
| `workouts` | id, user_id, scheduled_workout_id nullable, status, name, started_at, ended_at, local_date, timezone, revision, body_weight_snapshot_kg, notes |
| `workout_pauses` | workout_id, started_at, ended_at |
| `workout_exercises` | id, workout_id, exercise_id, order, target_snapshot, load_convention_snapshot, muscle_mapping_snapshot (muscle IDs and roles), mapping_version, superset_group, replaced_exercise_id, notes |
| `workout_muscle_metrics` (derived, optional cache) | workout_id, workout_revision, muscle_group_id, direct_sets, secondary_sets, algorithm_version; rebuild from set logs and mapping snapshots |
| `workout_sets` | id, workout_exercise_id, set_number, type, status, weight_kg, reps, duration_seconds, rpe, rir, completed_at, notes, revision |
| `workout_metrics` | workout_id, workout_revision, algorithm_version, duration_seconds, volume_kg, gross_kcal, net_kcal, estimate_inputs |
| `personal_records` | id, user_id, exercise_id, record_type, source_set_id, value, achieved_at, comparable_load_key |
| `daily_check_ins` | id, user_id, local_date, sleep_hours, sleep_quality, energy, fatigue, stress, motivation, notes, revision |
| `muscle_soreness_logs` | check_in_id, muscle_group_id, severity |
| `recovery_scores` | id, user_id, local_date, muscle_group_id nullable, state, score nullable, factor_details, data_completeness, algorithm_version, computed_at |
| `body_measurements` | id, user_id, local_date, weight_kg, body_fat_pct, source, circumference fields, notes |
| `progress_photos` | id, user_id, local_date, private_object_key, category, status |
| `cardio_activities` | id, user_id, workout_id nullable, activity_type, duration_seconds, distance_m, intensity, incline, MET snapshot, calories |
| `ai_conversations` | id, user_id, title, created_at, archived_at |
| `ai_messages` | id, conversation_id, role, content, created_at, provider metadata reference |
| `ai_recommendations` | id, user_id, type, target_id, target_version, status, proposed_payload, applied_payload, evidence, rationale, expires_at |
| `ai_reports` | id, user_id, report_type, period_start/end or workout_id, source_revision, status, content |
| `ai_usage_logs` | id, user_id, operation, provider, model, prompt_version, tokens_in/out, estimated_cost, duration, status |
| `ai_prompt_versions` | id, purpose, version, content, status, created_by |
| `fitness_rule_versions` | id, rule_type, version, configuration, source_reference, status |
| `notifications` | id, user_id, type, payload, read_at, deduplication_key |
| `notification_preferences` | user_id, type, enabled, local_time, channel, quiet_hours |
| `push_subscriptions` | id, user_id, encrypted subscription metadata, status |
| `idempotency_keys` | user_id, key, operation, request_hash, result reference, expires_at |
| `audit_logs` | id, actor_id, action, entity_type, entity_id, redacted_metadata, created_at |

River-managed job tables and migration bookkeeping are infrastructure tables. Use JSONB for bounded versioned snapshots, structured proposals and configuration, not as a substitute for relational workout/set data.

### 12.2 Core relationships

```mermaid
erDiagram
    USERS ||--o{ PROGRAMS : owns
    PROGRAMS ||--o{ PROGRAM_VERSIONS : versions
    PROGRAM_VERSIONS ||--o{ PROGRAM_WEEKS : contains
    PROGRAM_WEEKS ||--o{ PROGRAM_DAYS : contains
    PROGRAM_DAYS ||--o{ PROGRAM_EXERCISES : prescribes
    PROGRAM_DAYS ||--o{ SCHEDULED_WORKOUTS : schedules
    USERS ||--o{ WORKOUTS : performs
    SCHEDULED_WORKOUTS o|--o{ WORKOUTS : links
    WORKOUTS ||--o{ WORKOUT_EXERCISES : contains
    WORKOUT_EXERCISES ||--o{ WORKOUT_SETS : records
    EXERCISES ||--o{ WORKOUT_EXERCISES : identifies
    EXERCISES ||--o{ PROGRAM_EXERCISES : identifies
    EXERCISES ||--o{ EXERCISE_MUSCLES : targets
    MUSCLE_GROUPS ||--o{ EXERCISE_MUSCLES : classified
    USERS ||--o{ DAILY_CHECK_INS : logs
    DAILY_CHECK_INS ||--o{ MUSCLE_SORENESS_LOGS : contains
    USERS ||--o{ BODY_MEASUREMENTS : logs
    USERS ||--o{ AI_RECOMMENDATIONS : receives
    USERS ||--o{ AI_CONVERSATIONS : owns
    AI_CONVERSATIONS ||--o{ AI_MESSAGES : contains
```

The scheduled-workout relationship permits historical discarded attempts; a partial unique constraint enforces at most one non-discarded linked session.

### 12.3 Constraints and indexing

- Unique normalized email; one check-in and canonical daily measurement per `(user_id, local_date)`.
- Partial unique indexes for one active/paused workout and one active program per user; unique program version number within program.
- Unique completed/non-discarded scheduled session link; unique set ordering within a workout exercise; unique exercise/muscle and exercise/equipment relationships.
- Index workout history on `(user_id, local_date DESC)`, scheduled occurrences on `(user_id, local_date, status)`, exercise history join keys, check-in dates, record lookup, report periods and AI job states. Use search indexing when catalog/query volume warrants it.
- Check constraints for nonnegative duration/load/distance where applicable, valid rating scales and positive reps on applicable completed sets. Assistance has explicit semantics, not ambiguous negative resistance.
- Use transactions and optimistic revision checks for completion, program activation, proposal acceptance and offline synchronization. Add pagination and bounded date ranges to historical queries.
- Archive catalog data referenced by history; account deletion must still delete or anonymize personal data according to policy. No indiscriminate soft-deletion of sensitive content forever.

### 12.4 Offline and conflict handling

P0: IndexedDB stores unsaved drafts and pending writes with local identifiers. A local draft is not equivalent to a committed server record. Retry when online and reconcile response versions; display unsaved state. Clear user-scoped caches on logout/account switch and avoid caching private photos or coaching responses in service worker caches.

P2: IndexedDB outbox contains operation ID, client entity UUID, action, payload, base revision and creation timestamp. Sync on app open/reconnect and manual retry; background sync is best effort only. Server deduplicates idempotency keys and returns authoritative revision. Merge independent set additions, but conflicting edits to the same field require user review. No last-write-wins for completed workout edits, program changes or deletions. Show unresolved operations and allow export/recovery if synchronization fails. Session completion waits for successful dependent set synchronization or remains visibly pending.

## 13. API surface

All routes below are illustrative contracts under `/api/v1`. Full OpenAPI specification, payload definitions and status/error examples are implementation deliverables. Use authenticated same-origin HTTPS, ownership checks, cursor pagination, request IDs and consistent errors.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | Account and session lifecycle |
| POST | `/auth/password-reset`, `/auth/password-reset/confirm` | Password recovery |
| GET/PATCH | `/me`, `/me/profile`, `/me/preferences` | Profile and preferences |
| GET/POST | `/me/goals`, `/gyms` | Goals and equipment profiles |
| GET | `/dashboard` | Today's consolidated view |
| GET/POST | `/exercises` | Search catalog / create custom exercise |
| GET/PATCH/DELETE | `/exercises/{exerciseId}` | Detail / edit or archive owned exercise |
| GET | `/exercises/{exerciseId}/history` | Comparable performance history |
| PUT/DELETE | `/exercises/{exerciseId}/favorite` | Favorite state |
| GET/POST | `/workouts` | History / start session |
| GET | `/workouts/active` | Recover active session |
| GET | `/workouts/{workoutId}/muscles` | Planned and actual muscle counts, contributors, coverage and algorithm version |
| GET | `/scheduled-workouts/{occurrenceId}/muscles` | Planned muscle distribution before starting |
| GET | `/progress/muscles?from=&to=` | Period muscle distribution and contributing sessions (P1) |
| GET/PATCH/DELETE | `/workouts/{workoutId}` | Details / edit / discard or delete |
| POST | `/workouts/{workoutId}/pause`, `/resume`, `/complete` | Session transitions (all scoped to workout) |
| POST | `/workouts/{workoutId}/exercises` | Add session exercise |
| PATCH/DELETE | `/workouts/{workoutId}/exercises/{workoutExerciseId}` | Modify exercise |
| POST | `/workouts/{workoutId}/exercises/{workoutExerciseId}/sets` | Create/log set |
| PATCH/DELETE | `/workouts/{workoutId}/exercises/{workoutExerciseId}/sets/{setId}` | Update or remove set |
| GET/POST | `/workout-templates`, `/programs` | List/create templates and programs |
| GET/PATCH/DELETE | `/programs/{programId}` | Inspect/edit/archive program |
| POST | `/programs/{programId}/activate` | Activate program |
| GET | `/programs/{programId}/versions` | Revision history |
| GET | `/calendar?from=&to=` | Schedule and activity history |
| PATCH | `/scheduled-workouts/{occurrenceId}` | Reschedule/skip occurrence |
| GET/PUT | `/check-ins/{localDate}` | Read/upsert manual daily check-in |
| GET | `/check-ins`, `/recovery` | Check-in and readiness history |
| GET | `/progress/strength`, `/progress/volume`, `/progress/records`, `/progress/adherence` | Analytics |
| GET/PUT | `/measurements/{localDate}` | Read/upsert canonical daily measurements |
| GET | `/measurements` | Measurement history |
| POST | `/progress-photos` | Authorized upload initialization |
| POST/DELETE | `/progress-photos/{photoId}/complete` (POST), `/progress-photos/{photoId}` (DELETE) | Finalize/delete private media |
| GET/POST | `/cardio-activities` | Cardio history/logging |
| POST | `/ai/program-generations`, `/ai/workout-adjustments` | Start AI proposal jobs |
| GET | `/ai/jobs/{jobId}` | Job status and result reference |
| GET/POST | `/coach/conversations` | Conversations |
| GET/POST | `/coach/conversations/{conversationId}/messages` | Chat history / send message |
| GET | `/ai/recommendations`, `/ai/reports` | Proposals and reviews |
| POST | `/ai/recommendations/{recommendationId}/decisions` | Accept, modify, reject with expected version |
| GET/PATCH | `/notifications`, `/notifications/{notificationId}` | List/read state (GET list, PATCH item) |
| POST | `/sync/operations` | Offline outbox synchronization (P2) |
| POST/GET | `/me/exports`, `/me/exports/{exportId}` | Request/download user export |
| DELETE | `/me` | Confirmed account deletion |
| GET/POST/PATCH/DELETE | `/admin/...` | Role-gated administration |

Recommended HTTP semantics: 201 create, 202 accepted asynchronous job, 200/204 successful change, 400 malformed request, 401 unauthenticated, 403 forbidden, 404 not found/hidden unauthorized resource, 409 conflict or stale revision, 422 domain validation, 429 rate limit, 503 temporary dependency unavailability.

## 14. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Proposed p95 server latency ≤ 300 ms for normal set writes and ≤ 700 ms for bounded dashboard queries under representative load, excluding network and AI. Benchmark and revise targets with observed infrastructure. |
| Availability | Proposed 99.5% monthly core service availability initially; AI outage must not cause a tracker outage. |
| Reliability | Transactional completion and program changes; idempotent retries; retryable jobs with maximum attempts and failure visibility. |
| Security | TLS, HttpOnly/Secure/SameSite cookies, CSRF protection on writes, session rotation/revocation, Argon2id, rate limits, parameterized SQL, authorization on every owned object, restricted upload types and secure headers. |
| Privacy | Minimize sensitive data, private media, explicit AI processing notice, export/deletion, least privilege and redacted telemetry. Define retention and deletion timelines before launch. |
| Accessibility | Target WCAG 2.2 AA; keyboard navigation, focus management, contrast, screen-reader labels, accessible chart summaries. |
| Compatibility | Test recent Chrome/Edge/Firefox desktop and Chrome Android/Safari iOS; feature-detect PWA capabilities. |
| Observability | Structured logs, request IDs, error/latency metrics, DB pool utilization, queue lag, AI validation errors, token usage and cost; health/readiness probes. |
| Backup/recovery | Automated encrypted DB backups, object storage lifecycle, documented restore drills; initial proposed RPO 24 h / RTO 4 h subject to infrastructure and budget review. |
| Localization | Internationalized labels, configurable units, IANA timezone, locale-aware numbers/dates; English initial UI with future localization supported. |

## 15. Security and operational model

- Serve frontend and `/api` under a common origin where practical; independent containers/deployments remain possible. Apply CSP and other secure headers. Use CSRF tokens/origin validation and avoid storing session credentials in localStorage.
- Use per-environment configuration and secret injection; development, staging and production data separated. Never send provider secrets to frontend or log sensitive user data.
- Keep Go API stateless except database-backed sessions; worker processes background jobs using scoped service roles. Run database migrations as an explicit deployment step with rollback/forward-fix strategy.
- Private object buckets, signed upload/download URLs with short TTL, server-side ownership verification, file size/type limits and cleanup for orphaned uploads. Ensure deletion also covers cached/derived media.
- Provide account deletion confirmation/re-authentication and revoke sessions immediately; process database, media and AI content deletion through a retryable workflow, respecting disclosed backup retention and legal requirements.
- Configure data-processing terms and privacy policy before sending user health-related or fitness data to an AI provider. Review applicable jurisdictional requirements before public launch.

## 16. Testing and release acceptance

### 16.1 Test strategy

- Go unit tests for load conventions, units, MET gross/net, e1RM, adherence, readiness missing-data behavior, progression signals, timezones and state transitions.
- PostgreSQL integration tests with Testcontainers for migrations, ownership, partial unique constraints, concurrent writes, transaction rollback and historical recalculation.
- OpenAPI contract tests and generated client compatibility checks for both applications.
- Frontend component tests for numeric input, set completion, timer reload, save status, error recovery, accessibility and mobile layouts.
- Playwright end-to-end tests at representative mobile/desktop viewports, including slow/offline connectivity, session reload, program editing and cross-account isolation.
- AI tests with fake provider in CI, structured-output fixtures and a controlled evaluation set for invalid IDs, missing context, unsafe progression, stale proposals, injection and privacy leaks. Live-provider smoke tests in staging only with synthetic data.
- Security tests for CSRF, session expiration, rate limiting, object-level authorization, upload validation and admin role boundaries.

### 16.2 Critical acceptance scenarios

| Scenario | Pass criteria |
|---|---|
| New user without AI | Registers, sets profile, manually creates program and logs workout successfully. |
| Gym mobile logging | Start planned workout within two taps; prefilled set completion in one tap; keypad usable at 360 px. |
| Refresh during session | Completed writes and recoverable pending drafts preserved; timers recompute from timestamps. |
| Duplicate request | Retried set creation/finish does not duplicate sets, records, occurrence completion or AI jobs. |
| Manual sleep | Enter 7.5 hours, skip optional fields; date and missing values handled correctly. |
| Workout calculation | Verified fixture produces expected volume and calories; incomplete sets excluded; clear net/gross labels. |
| Muscle visualization | Planned/actual separated; primary/secondary distinct; set completion and undo update maps; historical mapping stable; accessible front/back views and legends; no AI dependency. |
| Program change | Future-only revision; historic targets and actual workout unchanged. |
| AI failure | Core session completion succeeds; review shows failure/retry rather than blocking. |
| AI proposal | Invalid exercise rejected; user confirmation required; stale revision returns conflict. |
| Historical correction | Updating/deleting completed set updates records, metrics and invalidates affected recommendations. |
| Privacy | User A cannot read User B's workouts, notes, check-ins, coach conversations or private photos. |
| Recovery uncertainty | Missing data yields insufficient-data state; reported pain suppresses automatic increase. |
| Offline logging (P2) | Offline additions sync exactly once; same-field conflicts visible; no silent data loss. |
| Timezone | Jakarta local midnight correctly separates daily check-ins and scheduled sessions; DST cases tested in another zone. |

## 17. Implementation roadmap

| Phase | Deliverables | Exit criteria |
|---|---|---|
| 1 — Foundation | Monorepo, Go API, React mobile shell, PostgreSQL, migrations, CI, auth, profile, onboarding | Secure login and profile workflow; mobile navigation; CI green |
| 2 — Workout core | Catalog, search, templates, active session, sets, timers, autosave, history, anatomy component and exercise/live/completed maps | Complete and recover a workout on mobile without AI; actual heatmap matches set logs |
| 3 — Programs & calculation | Manual plans, versions, scheduling, calendar, MET/volume/records, basic progress, planned muscle map | Planned vs actual lifecycle and deterministic metrics tested |
| 4 — Check-in & recovery | Manual sleep/condition, recovery heuristic, sleep and soreness views, muscle map | Missing-data and conservative recommendation behavior verified |
| 5 — AI intelligence | Provider abstraction, worker, workout/program generation, adaptive proposals, coach chat, review, conversational logging | Structured validation, approval workflow, outage fallback and evaluation pass |
| 6 — Progress & admin | Advanced analytics, period muscle maps and comparison, body measurements/photos, weekly/monthly reports, admin configuration/usage | Privacy, history edits and report correctness verified |
| 7 — Expanded web features | Cardio, notifications, PWA installability, full offline sync, export/deletion hardening | Offline conflict and cross-browser tests pass |
| 8 — Production readiness | Load/security testing, backup restore, observability, accessibility, staging pilot | Release checklist signed off; known limitations documented |

Account deletion, privacy protections, basic export and security controls are prerequisites for any public launch even if enhanced workflows are delivered later. Phase 3 completes the core tracker; phases 4–6 deliver the initial AI-assisted product. Phase 7 is an enhancement, not a launch dependency unless offline usage becomes essential during pilot feedback.

## 18. Open decisions and risks

| Item | Proposed default / action |
|---|---|
| Visual branding and name clearance | Vero is the selected product name. Design tokens, logo, palette, tagline, domain availability and trademark clearance remain open. |
| AI provider/model | Provider-agnostic; select after evaluating quality, price, latency and privacy terms. |
| Monetization | Not specified; no payment/subscription module in initial scope. Keep quotas configurable. |
| Authentication and email vendor | First-party session auth proposed; transactional email provider to be selected. |
| Exercise content/media | Build or license catalog and verify muscle mappings and demonstrations. No unlicensed scraping. |
| Anatomical SVG artwork | Select or commission original/licensed front/back art; verify anatomy and region IDs, mobile readability, and accessibility before release. Final visual asset and color palette remain open. |
| Recovery formula and MET values | Initial heuristics require reference review and testing; avoid implying clinical validity. |
| Offline scope | P0 draft resilience, P2 full offline sync; reassess based on gym connectivity pilot. |
| Infrastructure and retention | Deployment region, hosting budget, backup retention and deletion policy TBD. |
| AI cost and latency | Budgeted context, quotas and measured usage; reviews asynchronous. |
| Device/browser limitations | PWA installation, push and background behavior vary; core browser experience remains primary. |
| Data integrity | Versioned program targets, idempotency, transactions and historical recomputation. |
| Sensitive user information | Private-by-default storage, access checks, minimization and provider disclosure. |

## 19. Definition of done

A feature is complete when its functional acceptance criteria pass, relevant mobile screens and empty/error states are implemented, authorization and validation are enforced, API contracts and migrations are updated, automated tests cover normal/failure paths, and observability is sufficient to diagnose failures. AI features additionally require structured-output validation, user-control checks and a deterministic fallback for core tracking.

The AI-assisted initial release is ready when a user can register, set goals, create a program manually or with AI, manually record sleep and condition, log and finish workouts from a phone, see estimated calories and performance history, receive an AI review, and approve a future training adjustment without losing historical data. It must remain usable when AI is disabled or unavailable.

---

**End of PRD**
