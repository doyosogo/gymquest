# GymQuest persistence foundation

This milestone implements isolated JavaScript modules in `src/persistence/` with Node-based Vitest coverage. React continues to use its original LocalStorage helpers and page-level reads and writes. The new keys are exercised by synthetic tests. A later approved integration must choose when to run migration and when to switch application reads and writes.

## Legacy contract verified in source

| Key | Source and stored data |
| --- | --- |
| `workouts` | `CreateWorkout.jsx` appends `{ id, name, exercises }`. The ID comes from `Date.now()`. Exercises are ordered whole ExerciseDB objects. They normally carry a provider ID, with optional catalog metadata and instructions. IDs may repeat across entries. |
| `completedWorkouts` | `WorkoutLog.jsx` appends `{ id, workoutName, exercisesCompleted, totalExercises, loggedExercises, totalVolume, xpEarned, date }`. The ID comes from `Date.now()` and the date is a UTC ISO completion instant. Logged rows store name, optional target/equipment, sets, reps, weight and volume. The logger has no saved routine/exercise link or session start. History already tolerates missing logged rows and dashboard tolerates missing volume for display. |
| `personalRecords` | `prUtils.js` stores an object keyed by the displayed exercise name. A record carries name, optional target/equipment, independent best weight and best exercise volume, and an ISO timestamp for the most recent improvement. |
| `xp`, `streak` | Numeric strings, read with numeric coercion and a fallback of zero. XP includes both session and weekly rewards. Level is derived as floor(XP / 100) + 1. |
| `lastWorkoutDate` | `WorkoutLog.jsx` stores the local `Date#toDateString()` day for streak updates. It does not encode a timezone or start timestamp. |
| `weeklyClaim-YYYY-Wn` | `questUtils.js` writes the string `true` after adding 100 XP. The period key is a legacy local-calendar label. No claim timestamp is stored. |

`storage.js`, Dashboard, History, Achievements, PersonalRecords and the insight/quest utilities read these same keys. No additional production storage key was found. Draft form entries are in component state. Legacy completion updates XP, appends history, updates PRs and writes streak fields in separate steps. A failure can split those updates. The weekly quest counts sessions since local Sunday and checks a separate claim marker. Levels, weekly quest progress and five achievement flags derive from persisted XP, streak, workout count and exercise count. There is no achievement unlock history. Derived weekly and achievement flags can change when their inputs change. Legacy PRs and stored totals duplicate information from observations, sometimes inconsistently. Legacy JSON reads can throw on malformed text or later fail on the wrong shape.

## Version 1 envelope

`model.js` provides `SCHEMA_VERSION`, `emptyState()`, validation and observation calculations.

| Part | Contract |
| --- | --- |
| `gymquest:state:v1` | One JSON envelope with `schemaVersion: 1`, `weightUnit: "kg"`, ordered `routines`, `completedSessions`, nullable `activeSession` and `progression`. A valid stored empty envelope is different from a missing key. |
| `routines` | Each template has its own ID, display name and ordered entries with slot IDs and exercise snapshots. Imported entries also retain original catalog objects. Provider IDs are retained separately from namespaced exercise IDs. |
| Sessions | A completed session has a stable session ID, source, frozen-in-time routine name and copied exercise snapshots. A routine ID is optional and only a reference. Completion time is required. Start time is optional for completed records. A future draft needs start/update instants, can have empty set lists and has no completion totals. A completed ID cannot also be active. |
| Observations | An imported `legacy-aggregate` captures count, reps and external kilograms as entered. A `recorded` session uses `individual-sets` arrays with session-unique set IDs, reps, load and optional event timestamps. Mixed representations and reused set IDs are rejected for a session. |
| Progression | Total XP and streak are stored counters. Local workout day is optional. Achievement records have unique IDs and unlock timestamps. Reward claims have unique IDs and unique quest/period pairs. Imported claims may have neither an award timestamp nor a known per-claim XP value. Legacy PRs retain their original name keys and stored maxima. New PRs use resolved exercise IDs. |

New IDs can be allocated once using `createEntityId()` (UUID from Web Crypto). Keep the same session ID for every retry and during draft recovery. Imports assign deterministic, namespace-prefixed IDs from source positions in a reviewed snapshot. Old timestamp IDs are aliases. Collisions retain separate entries and are reported. Missing exercise IDs on logged legacy rows and name-keyed PRs are unresolved, even if a routine contains an exercise with that name. Catalog IDs from the same provider identify catalog exercises. Positions identify distinct occurrences. Imported IDs are stable across identical replays. Reordered legacy snapshots require a new review before cutover.

Example synthetic observations:

```js
{ kind: 'legacy-aggregate', setCount: 3, reps: 8, weightKg: 60 }
// Volume 1,440. The entry provides no set event timestamps.

{ kind: 'individual-sets', sets: [
  { id: 'set:1', reps: 8, load: { kind: 'external', kg: 60.5 } },
  { id: 'set:2', reps: 6, load: { kind: 'bodyweight' } },
] }
// Known external volume 484. The bodyweight entry contributes no known external volume.
```

Sets/reps are positive safe integers. Loads and volumes are finite non-negative numbers, including explicit zero and decimal kg. A legacy numeric zero preserves the original entry without inferring whether the exercise was bodyweight. Bodyweight and unknown loads are distinct from a known external load in new records. Counts, XP and streak are non-negative safe integers. Dates are UTC ISO instants with milliseconds or calendar days where specified. New set timestamps, when provided, must fall within the known session bounds. Names and IDs must be non-empty, and record arrays reject duplicate identities in their defined scope. Exercise metadata, provider identity on old rows, some legacy summaries and dates such as an unknown start time can be absent. Unsupported versions, invalid structure and JSON syntax errors return distinct results.

Volume for migrated observations uses the legacy sets × reps × load formula. If a recorded legacy total differs, the valid original number is retained as `legacyReportedVolumeKg` and a report issue identifies the field. A summary-only legacy session can retain a valid total without observed sets. If only some observations survive, computed volume covers those surviving observations and the raw backup holds all original values. New sessions calculate volume from actual known external loads. PRs track maximum recorded external weight and maximum volume for one exercise entry, potentially across different sessions. There is no estimated one-rep max. Lifetime XP and stored claims are authoritative for migration, while level and legacy achievement eligibility are derived. Importing history does not recalculate stored XP, grant rewards or fabricate an achievement ledger. A future UI can preserve existing achievement presentation by applying the old eligibility rules to imported counts and progression.

## Migration, backup and recovery

`migration.js` inspects a Storage-compatible adapter and prepares a deterministic candidate and report. `repository.js` wraps Storage with structured results. Pass a Storage-like object with `length`, `key`, `getItem` and `setItem`. If accessing LocalStorage itself is disallowed, the caller must catch acquisition failure and pass an unavailable adapter. Reports use codes and paths. Recovery APIs may contain private training data and must stay local.

1. `read()` distinguishes missing, saved, unavailable, read-failed, invalid JSON, invalid state and unsupported version. A higher `gymquest:state:vN` key or a newer envelope version blocks selection of v1. Ordinary writes require the exact revision returned by `read()`. Initialisation requires an explicit null revision and refuses to bypass recognised legacy keys.
2. `planMigration()` reads all six fixed legacy keys and enumerates the weekly-claim prefix without writing any keys. It produces `ready`, `recoverable`, `missing`, `already-versioned` or a structured error. The report includes import counts and review issues. Unreadable values and invalid records remain in the raw snapshot. Parseable data is retained where the domain facts can be validated. The plan identifies duplicate IDs, unresolved identities and suspect values without guessing their meaning. Reviewable proposals require explicit `acceptRecovery: true` to commit.
3. `commitMigration(plan.legacySnapshot, options)` re-reads legacy storage and independently prepares and validates the candidate. Changes to the raw snapshot require a fresh review. It writes and verifies `gymquest:legacy-backup:v1` before saving state. The backup contains exact legacy strings and nulls for absent fixed keys. An unreadable, unavailable or conflicting backup stops the commit. A state-write failure preserves the backup and original keys. An identical retry can reuse a verified backup. A successful migration is subsequently reported as already versioned.
4. `readBackup()` supplies the raw snapshot as recoverable data. It never overwrites legacy keys. At this milestone the app is already on the legacy path. After a separately approved cutover, rollback first stops v1 writes and switches application readers/writers back to legacy. Original legacy data then remains available on its original origin. Export v1 before rolling back if it has accepted newer changes. The legacy UI cannot interpret individual-set observations, and rollback cannot merge or replay v1 writes. If legacy keys are lost, `readBackup()` can recover the raw strings while that backup remains available. An explicit recovery UI, export to a separate location and conflict-confirmed restoration to legacy are future work.

Writes validate both the candidate and its serialised representation. Invalid input, failed serialisation, read errors, quota and write failures return unsuccessful results. A thrown `setItem` leaves the previous value intact under the native LocalStorage contract. The adapter also verifies the stored string before acknowledging success. A failed read-back leaves the outcome uncertain. Re-read before acting, and retain the same session ID when retrying a completion. Revision comparison reduces stale writes but is not an atomic compare-and-swap. LocalStorage is synchronous, origin/profile-bound, readable by same-origin scripts and subject to quota, eviction or deletion. Backup and state keys are separate writes. Neither a verified backup nor a single-envelope write provides crash durability, cross-tab locking, or recovery from complete site-data deletion. Future integration must coordinate concurrently open legacy and new tabs, and choose a safe external export mechanism.

## Completion boundary and verification

`completion.js` offers pure `prepareCompletion()` plus `persistCompletion()`. The upstream caller supplies a stable session ID and the completed exercise observations. A matching draft supplies routine context if present. The transition validates the proposal, copies its snapshots, rejects previously completed IDs, computes volume and the legacy workout XP rule (10 per logged exercise plus a 50 XP full-session bonus), and prepares history, PR and XP updates together. The prepared candidate has no side effects. The persistence operation returns completion success only after a successful save. A sequential retry of the same ID does not add history, XP or claims. Completion preserves quest claims, achievement records and streaks. Calendar policy, eligibility, rest timers, user feedback and app-level recovery wiring need an approved integration.

Run `npm test` for watch mode, `npm run test:run` for the full suite or `npm run test:run -- tests/migration.test.js tests/completion.test.js` for targeted coverage. Vitest 5.1.2 supports the installed Node 24.13.1 and Vite 8.0.10, and runs these tests in Node without a browser dependency. Fixtures contain synthetic versions of the current keys and use injected storage. Behavioural coverage includes the backup failure/retry sequence, corrupt storage, malformed imports, detached snapshots and duplicate completion.

Before cutover, approve the migration review and rollback interaction, handle unavailable storage at bootstrap, add browser regression coverage, and define cross-tab behaviour. Plan early security remediation for the ExerciseDB credential in the client and media URLs, environment ignore gaps and the existing advisory set before a public demo. The foundation adds no new credential flow.
