# Workout completion and training history

## Routes

| Route | Purpose |
| --- | --- |
| `/history` | Training history with search, period and progression through results |
| `/history/:sessionId` | Read-only details for a completed workout |
| `/history/:sessionId/complete` | Verified completion summary for the saved workout |

Workouts retains its History navigation, and Dashboard recent workout names link directly to details. A successful Finish replaces the workout workspace in browser history with a completion URL for the saved ID. The summary offers Dashboard, details and history. An unknown ID offers a route back to History. These views read completed state and perform no training writes.

## Completion hierarchy and meaning

The summary leads with confirmation and the saved workout name, then statistics, actions, any available new records and exercise results. Actual individual sets contribute their reps times external kg, summed across logged observations. Unlogged planned work contributes nothing. Individual sessions show their logged set count. Aggregate sessions retain their stored total and render each aggregate observation as sets × reps × load. They have no reconstructed individual rows. External zero remains a measured value, and missing values show unavailable or are omitted.

Saved earned XP is shown when present, including an explicit zero. Historical rewards are not reconstructed. Performed exercise count uses the saved count where available. If that count is missing, the number of retained entries is labelled as recorded, since migration can leave incomplete detail. Duration, calories and other unsupported statistics are omitted.

A partial confirmation remains required when applicable. The immediate summary can show the verified number of unfinished exercise targets from the active session. It can still show a known performed-versus-total shortfall using saved counts if navigation context is absent. Some historical set-target shortfalls therefore cannot be displayed on direct access.

PR highlights come from strict changes against the records present before the verified completion. Load and exercise-entry volume improve independently, and a tied metric or zero-only baseline gets no highlight. Repeated instances with the same resolved identity produce one highlight group. The established PR update and XP rules remain unchanged. The optional highlight data is browser navigation context, not a stored event ledger. A refresh may retain that context, while a direct link or new tab can show the same session without it.

## Search and layout

History defaults to newest completion first, with later insertion first on a timestamp tie. Search collapses whitespace, ignores case and matches the saved workout name. Last 7 and Last 30 days count local calendar dates including today, starting at local midnight six or 29 dates ago and ending at the current time. All time preserves the whole saved timeline. Search and period combine and are reflected in the URL. Clear filters restores the full list. The UI renders 12 results at a time and reports the total number of matches.

The desktop view uses compact history rows and a two-column exercise detail layout where space permits. Phones stack results and actions, keep the normal bottom navigation, and use labelled set tables. Native search and filter controls retain keyboard interaction. The result count uses a status region. Unknown IDs, empty history, empty filters and incomplete legacy data have separate messages. Browser emulation does not establish physical-device or screen-reader conformance.

## Verification

The retained Chrome harness uses isolated synthetic data. Its full and partial summaries come from logging different actual sets against Upper Body A. Training history includes migrated aggregate data and modern individual sets. Run `npm run test:run` and `node tests/browser/persistence-smoke.mjs` with the project test services running.

All screenshots are under `docs/screenshots/milestone-12/`.

| Screenshot | Viewport |
| --- | --- |
| `workout-complete-desktop.png` | 1440 × 900 |
| `workout-complete-mobile.png` | 390 × 844 |
| `workout-complete-small-mobile.png` | 320 × 568 |
| `workout-partial-summary.png` | 1440 × 900 |
| `history-desktop.png` | 1440 × 900 |
| `history-mobile.png` | 390 × 844 |
| `history-filtered.png` | 1440 × 900 |
| `history-empty.png` | 390 × 844 |
| `workout-detail-desktop.png` | 1440 × 900 |
| `workout-detail-mobile.png` | 390 × 844 |
| `legacy-workout-detail.png` | 1440 × 900 |
