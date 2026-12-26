# Active workout engine

## Lifecycle and data contract

Opening `/workout-log` or `/workout-log?routine=<id>` reads the saved application state. Start workout is the explicit mutation. It requires a nonempty saved routine and an unused session UUID. Only one session can occupy `activeSession`. An active session takes precedence over the routine in the URL. Users must complete it or explicitly discard it before starting another.

Schema v1 already supports recorded sessions and individual sets. A started session clones the routine name, ID and ordered exercise entries, including entry identities, exercise metadata, catalog data and original prescriptions. Its `currentEntryId` and each entry's optional `targets` extend the active representation without a migration. Session target overrides leave the source prescription intact. Changing or deleting a template does not change the active session.

## Plans and observations

Existing prescriptions provide suggested sets, reps and external kg. There are no numeric defaults for unspecified fields. The set form starts with the current target reps and load when present. Targets do not create sets. The user logs each set explicitly, can log beyond the target or can skip an exercise. Every saved observation has a stable set ID, positive safe-integer repetitions, finite non-negative external kg and a timestamp. Decimal loads and explicit zero are valid. A blank load cannot become a completed observation. Editing retains the set ID. Removal requires explicit confirmation. Repeated exercise instances have independent set lists.

The interface supports rep-and-load logging, not duration, distance, pace or calorie tracking. Known time- and distance-based catalog movements display a skip message. Legacy metadata can lack the classification needed to identify those movements. Volume is the sum of actual repetitions multiplied by actual external kg. The UI counts saved sets and shows set targets when known. It computes unfinished exercises from their planned set count or, with no count, whether the entry has any logged sets.

## Persistence and coordination

Start, navigation, target changes, set logging, set edits, set removal, rest timer controls, completion and discard use the existing repository and coordinated store. They compare the revision and verify the written state. Complete and discard confirmation apply to the revision the user reviewed. Set edits compare the original saved set and target edits compare the original targets, including when a storage event has already refreshed the view. Conflicts preserve recoverable input and require review. A failed write leaves the prior state. When write acknowledgement is uncertain, the workout store re-reads under the lock and reports success only when the candidate bytes match the saved state.

Verified observations, saved target changes, the current exercise and [rest timer state](rest-timer.md) survive navigation, refresh and reopening the same origin and browser profile. Input values for an unsubmitted set stay in memory per exercise while the workout page remains mounted. Unsubmitted target inputs live in their dialog. They do not survive reload or navigating away from the page. A failed save retains the mounted input. Clearing site data or changing origin, profile or device breaks recovery.

Web Locks coordinates cooperating tabs in a supported secure context. Without Web Locks, revision comparison and storage events still apply, but simultaneous writes by uncoordinated tabs cannot be ruled out. A tab cannot legitimately edit an already completed or discarded session using its stale ID.

## Completion, rewards and discard

Finish requires at least one logged set. Its confirmation explains unfinished targets, and completion includes every logged exercise and no empty entries. The existing completion helper verifies the proposal against the active recorded observations. History, PRs, streak, XP and clearing the active session are one verified write. [Progression](progression.md) defines the local-calendar streak and preserved seven-day achievement eligibility. The completion view distinguishes current level from the saved session award. The session ID is the completion identity. An already completed ID cannot append history or award XP again. After a verified save the app replaces the logger route with a read-only completion view for the saved session ID. Immediate unfinished-target and PR highlights are passed as optional browser navigation state. They are omitted when that context is unavailable, and the stored session remains the authority for statistics and earned XP.

The existing XP rule awards 10 per exercise instance with at least one logged set, plus 50 if every exercise instance has a set. The bonus is based on exercises logged, independent of whether every planned set was met. PRs retain separate maximum external kg and maximum per-entry volume under the established identity. Existing achievements, weekly rewards and calendar calculations are unchanged. Legacy aggregate history is displayed in its original format. New individual sets are displayed separately. A discard removes only the active session and awards no XP, record or history entry. Immediate personal-record highlights compare each changed record against the values before this completion, independently for weight and volume. Ties and zero-only baselines are omitted from highlights. The existing PR update policy is unchanged.

## Verification and engineering notes

Run `npm run test:run -- tests/active-workout.test.js` for the store cases and `node tests/browser/persistence-smoke.mjs` for the retained Chrome journeys. Use loopback preview 4177, dev 4178 and a fresh Chrome DevTools profile on 9227.

The browser harness replaced its aggregate logging interactions with explicit starts and logged sets while retaining imported aggregate history assertions. Keeping cursor, targets and observations in the same verified state avoided a second recovery store. Exact read-back after uncertain acknowledgement avoided treating either a temporary read failure or an unverified write as final. The focused layout uses a fixed mobile submit button within the existing form and reserves room below the final action. Automatic rest is included in the new-set mutation so a failed log cannot start a separate timer.
