# GymQuest persistence

Milestone 03 connects the version 1 LocalStorage foundation to the running application. Route components read from one React Context backed by `useSyncExternalStore`. `main.jsx` acquires browser storage once and constructs the store outside React rendering. The start promise is shared across effect replays. Routes retain local form values and wait for the result of a verified save before clearing them. No extra state-management or testing dependency is required.

## Startup and migration

| Situation | Behaviour |
| --- | --- |
| Fresh origin | Under the persistence lock, re-read storage and initialise one validated empty envelope. No demo sessions are seeded. |
| Legacy data only | Show a read-only preview with routine, workout, PR, XP, streak and claim counts. The notes identify fields with unresolved identity, invalid values or possible exclusions. Export is available before confirmation. Close older GymQuest tabs first. Recoverable candidates with warnings require an additional acknowledgement. |
| Valid versioned state | Open it as the authoritative state. Leave the legacy keys and any backup intact. |
| Corrupt versioned state | Show recovery and export the original raw values where readable. Legacy data stays separate and normal writes are blocked. |
| Unsupported schema | Block writes and offer export. A higher versioned key or an unsupported version inside the selected key can trigger this state. |
| Storage blocked or write fails | Show a recovery or operation-specific message. The user can recheck storage. Ordinary write failures keep the last saved data and retain form values while the route stays mounted. |

Confirmation re-inspects legacy storage, rejects changes since preview, validates the candidate and verifies the local backup before saving. Candidate storage must read back exactly before the app enters the ready path. Identical retries can reuse a verified backup. A conflicting or unreadable backup blocks cutover. Once versioned state exists, the app loads only that state. If a current envelope disappears mid-run, the store enters recovery. On a new page load, legacy data with a matching backup and no current envelope can still be reviewed explicitly, as the browser cannot distinguish an interrupted initial migration from a lost envelope.

## Stored data

| Key | Representation |
| --- | --- |
| `gymquest:state:v1` | JSON object containing `schemaVersion: 1`, `weightUnit: "kg"`, routines, completed sessions, optional active session through a nullable field, and progression. |
| `gymquest:legacy-backup:v1` | Versioned backup of original legacy storage strings, including null for absent fixed keys. Created and read back before the candidate is written. |
| `workouts`, `completedWorkouts`, `personalRecords` | Legacy JSON templates, session snapshots and name-keyed records. Retained for migration and recovery. |
| `xp`, `streak`, `lastWorkoutDate`, `weeklyClaim-YYYY-Wn` | Legacy counters, local day and claim markers. Retained for migration and recovery. |

Routines use stable UUIDs and ordered exercise slots. New routines retain the exercise provider's metadata, including instructions, and separate provider identity from display names. Migration assigns deterministic slot IDs and retains legacy ID aliases. Completed history owns independent snapshots. Imported history and PRs without provider identity remain unlinked, even when their names match current exercises.

Session sources and observation kinds are paired. Imported `legacy` sessions use `legacy-aggregate`, the current logger writes `logged-aggregate` sessions with `aggregate` observations, and the individually recorded foundation path uses `recorded` sessions with `individual-sets`. The new aggregate discriminator extends the v1 contract. Earlier foundation readers reject it rather than overwriting the envelope. Aggregate history retains its original observation format. The current interface logs distinct set events. Missing details in old history remain unknown. Original inconsistent legacy totals are retained as reported values in the envelope and raw backup.

## Routine management

The schema stays at v1. An ordered routine entry may include a `prescription` object with independently optional `setCount`, `reps` and `weightKg` fields. Sets and reps must be positive safe integers. Load must be finite and non-negative, including decimals and zero. An omitted field stays unspecified. These fields are template data. The workout engine copies these into its independent session as editable starting targets.

Create, edit, duplicate and delete use the same exclusive-lock, revision and read-back pipeline as completion. A routine edit compares the original template with the saved template inside the mutation. Ordinary unrelated writes can refresh the view revision without requiring users to restart editing an unchanged template. An edit retains entry IDs through reordering. Duplication allocates independent routine and entry IDs. Delete and edit affect only templates, so all completed-session snapshots, records and progression remain intact. Existing v1 routines without targets remain valid. No migration is needed. Milestone 09 adds and classifies local catalog entries without rewriting saved templates, completed workouts or personal records. Saved provider identities and metadata remain independent of local catalog slugs.

## Application operations and progression

The current workout logger accepts positive whole repetitions, decimal external kg and genuine zero weights. It only saves explicitly logged sets. Unfinished entries can be left out of a confirmed partial completion. For example, a synthetic `3 × 8 × 25.5 kg` observation contributes 612 kg of external-load volume. Independent maxima for recorded weight and per-entry volume update under resolved exercise identities. Legacy name-keyed PRs are displayed separately. Best recorded weight is distinct from estimated one-repetition maximum.

The logger uses the active session's UUID from explicit start through completion. A retry with the same ID cannot append a second session or award workout XP again. History, PRs, streak and XP are written together. The legacy XP rule stays at 10 per logged exercise plus 50 for all planned exercises. Achievements are derived from the old eligibility thresholds, including migrated counters. The UI does not infer historical unlock timestamps. A weekly claim adds its period marker and 100 XP in one save, with eligibility checked inside the mutation after re-reading storage.

The previous local Sunday workout-count window and week-key formula are preserved. The two can disagree near week and year boundaries. The window has no upper bound for future-dated data. DST can affect both week-key arithmetic and the streak's 24-hour comparison. A displayed streak remains stale after inactivity until another workout completes. These are legacy semantics pending an approved calendar change.

## Coordination and recovery export

On browsers that expose Web Locks in the current secure context, all cooperating application writes use the same exclusive origin lock. Mutations re-read and validate authoritative state inside the lock and check the revision used by the requesting route. Stale callers receive feedback and can retry after reviewing the refreshed data. Storage events refresh other tabs when the active state changes. A legacy-key event prompts users to close the old tab without merging its data. Older builds, dev tools and other same-origin writers do not participate in the lock. A browser without Web Locks shows a single-tab warning and uses synchronous validation, revision comparison and storage events. That fallback cannot guarantee simultaneous-write safety. Same-origin storage is synchronous and subject to browser quota and eviction.

`Export recovery copy` creates a local JSON download with `format: "gymquest-local-backup"`, export `schemaVersion: 1`, a UTC `exportedAt` instant and `keys` containing GymQuest legacy, backup and versioned values as strings. Recognised credential fields and credential-bearing URLs are omitted in the download copy. Original values and the verified in-browser backup remain intact. The export includes readable raw malformed or future state when present and excludes unrelated storage and environment configuration. Protect the file as private training data. Clearing site data removes the browser backup but does not remove a separately downloaded copy. For recovery, export first and open a compatible version of the app. Reverting to the legacy application exposes the legacy records only. Workouts recorded after cutover need a separate versioned export and do not transfer into legacy automatically. Backup import, reset and automatic restore are outside this milestone. Completion and history projections add no schema fields and never write history when viewed. A successful completion returns verified observation data and transient PR and unfinished-target context. Navigation can carry the transient context, while the stable session ID resolves saved exercise observations and rewards after reload or direct entry.

## Verification

- `npm test` watches behavioural tests. `npm run test:run` runs the complete suite, including the 38 foundation tests and the application-store tests.
- `npm run test:run -- tests/appPersistence.test.js` targets application integration.
- Browser regression uses `node tests/browser/persistence-smoke.mjs` with a credential-free preview at loopback port 4177, a credential-free Vite development server at 4178 for StrictMode, and isolated headless Chrome DevTools at 9227. The script uses the bundled catalog, blocks old exercise-provider requests and creates fresh synthetic browser contexts. Normal builds and servers need no credential. Start Chrome with a new project-local `--user-data-dir` and `--remote-debugging-port=9227`. Milestone 13 screenshot output goes to `docs/screenshots/milestone-13/`. The browser regression covers normal export through the Local data dialog and blocking migration/recovery. It also checks the [design system fixture](../design/design-system.md).

The [active workout engine](active-workout.md) documents implemented set logging and recovery. [Rest timers](rest-timer.md) use an optional active-session field and the same verified writes. Full gamification refinement remains future work. See the [security notes](security.md) for legacy credential handling and public-release checks.

The [Progress analytics workspace](../design/progress-analytics.md) derives period metrics and exercise observations from completed snapshots only. It preserves aggregate totals, does not link unresolved names, and reads saved all-time personal records independently of the filters. Progress performs no persistence writes or schema changes.
