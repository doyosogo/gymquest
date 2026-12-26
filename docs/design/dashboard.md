# Training dashboard

The approved desktop concept informed the monochrome ridge, prominent routine action, compact goal and metrics, and three-column reporting area. Mobile puts the routine action before progression and stacks the reports. Tablet uses two columns where space permits. Both dashboard URLs share the same page and shell.

The hero uses an original hand-authored local SVG, `src/assets/dashboard-ridge.svg`. Its layered paths and ridge lines are decorative and hidden from assistive technology. No photography, concept-image crop or remote asset is used.

The suggestion uses the last usable routine in saved order, including its exercise count and up to three exercise names. The URL query opens that routine for explicit start. A persisted session takes precedence and offers Resume workout with logged set count and recorded volume. All routines stays available in the logger. View Plans opens the saved-routine overview at `/plans`. Recent workout names link to their saved detail pages. An empty installation offers Create routine at `/create-workout`. Rendering the dashboard does not seed or schedule training.

| Display | Source and meaning |
| --- | --- |
| Workouts | Number of completed session records, all time |
| Recorded volume | Sum of available session totals in kilograms, all time. Aggregate observations multiply sets, reps and recorded load. Missing totals stay unknown and zero remains valid. |
| Records tracked | Number of stored PR entries, all time |
| Training progress | Up to seven completed sessions ordered by completion timestamp, with a collapsible text equivalent. One available value uses a summary. |
| Recent workouts | Three latest snapshots with saved names, dates, optional exercise counts and available volumes |
| Personal records | Three highlights ranked by maximum recorded load, with maximum recorded exercise volume and a legacy identity label where applicable |
| Weekly goal | Existing local-week count, three-workout target and idempotent 100 XP reward action |
| Level and XP | Existing saved XP and level formula, shown in the sidebar or a compact mobile row |

Session volume is descriptive across routines. Historical aggregate sets do not establish individual set events. The dashboard does not infer bodyweight load, session duration, calories, training schedule or planned sets. The Dashboard and Quests share the weekly goal card and the local Sunday period. See [Progression](../architecture/progression.md) for calendar and legacy claim semantics.

Run the retained `node tests/browser/persistence-smoke.mjs` with preview at port 4177, Vite dev at 4178 and isolated headless Chrome DevTools at 9227. The populated fixture calls the same routine and completion preparation operations as production, and only runs in the isolated harness. Expected captures are under [Milestone 07 screenshots](../screenshots/milestone-07/). Physical-device, non-Chrome and screen-reader verification are outside this run.

| Capture | Viewport |
| --- | --- |
| [Populated desktop](../screenshots/milestone-07/dashboard-desktop.png) | 1440 × 900 |
| [Populated mobile](../screenshots/milestone-07/dashboard-mobile.png) | 390 × 844 |
| [Populated tablet](../screenshots/milestone-07/dashboard-tablet.png) | 768 × 1024 |
| [Populated small mobile](../screenshots/milestone-07/dashboard-small-mobile.png) | 320 × 568 |
| [Empty desktop](../screenshots/milestone-07/dashboard-empty-desktop.png) | 1440 × 900 |
| [Empty mobile](../screenshots/milestone-07/dashboard-empty-mobile.png) | 390 × 844 |
| [Reward available](../screenshots/milestone-07/dashboard-weekly-goal-complete.png) | 1440 × 900 |

The Progress link opens the [analytics workspace](progress-analytics.md), where period metrics, exercise observations and saved all-time personal records remain distinct. The Dashboard retains its existing last-session chart.
