# Progress analytics

Progress stays at `/records`. The workspace has a period overview, volume and weekly consistency charts, searchable exercise performance, and an all-time personal records explorer. The mobile Exercise insights shortcut jumps past the overview charts. Desktop places paired charts side by side and phones stack them.

## Period and consistency

The default is Last 30 days. Last 7, Last 30 and Last 90 include today and start at local midnight on the first included date. They end at the current instant, matching Workout History semantics. All time includes every saved completed session. Overview and exercise performance share the selected period. Only `completedSessions` feed the selectors.

A training day is one local date with at least one completed workout. Several sessions on one day count once toward training days. Consistency groups those dates by Monday-start weeks. Finite periods show intervening zero weeks and count only dates within the period. The All time consistency chart shows up to the latest 13 calendar weeks through the last recorded training day. The all-time totals still cover every saved session. Zero days indicate absence of a recorded workout in that time, with no scheduling or streak interpretation.

## Metrics and volume

| Display | Definition |
| --- | --- |
| Completed workouts | Saved session count in the selected period |
| Training days | Distinct local completion dates |
| Recorded volume | Sum of available session external-load volume, with workout coverage shown |
| Individual logged sets | Count of saved individual set events, with the count of sessions using that format |
| Training volume chart | Per-local-date sum of known session volume, with up to the latest 90 training dates |
| Weekly consistency chart | Number of distinct training days in each displayed week |

Individual observations use repetitions multiplied by external kg for each applicable set. A measured zero stays zero. A recorded session with no measured external loads has unavailable external volume, distinct from the internal zero arithmetic used by the persistence model. When a recorded session contains both measured loads and unknown loads, the overview warns that only measured external volume contributes. Legacy aggregate volume uses its saved total, which can be the only available evidence. A missing legacy total is excluded and counted as unavailable. Legacy aggregate set counts stay in History and are never counted as individual set events.

Dates with no known volume have a missing value in the chart. Dates containing known and missing sessions show known volume and identify missing sessions in the text list. The volume chart describes recorded workload. The app does not calculate a fitness score, improvement percentage or an estimated one-repetition maximum.

## Exercises and personal records

Exercise search uses saved names and labels from completed observations. Resolved exercise IDs group across different routines and historical name changes. When identities are missing, each session and entry pair has its own option, labelled with its saved date and routine. No name-based linking occurs. Recorded exercise snapshots are independent of current routines and catalog entries.

Repeated instances of one identified exercise within a session combine by taking the greatest observed external load and summing the recorded external-load volume. Recorded sessions are counted once per matching session. The panel shows session count, maximum observed load in the selected period, and maximum load and total exercise volume in the latest matching session. Trends show the most recent 90 matching sessions when necessary. Text alternatives link each observation point to its saved workout.

Personal records use all saved values independently of the selected period. The explorer distinguishes maximum external weight from maximum **individual exercise-entry** volume. The latter is the established PR calculation and can be smaller than the sum of repeated entries in the exercise chart. An unresolved PR is labelled and retained without a performance link. Resolved PRs link to exercise performance where matching saved observations exist. Historical PR events and dates are not reconstructed.

## Accessibility and verification

Native selectors have visible labels and keyboard support. Every chart has a labelled metric, a zero-or-single-value state where applicable, and an expandable textual data alternative. Chart data remains readable independently of colour. Volume and exercise charts use the existing Recharts dependency. Numeric values and labels can wrap or use compact scientific notation for unusually large magnitudes.

Run `npm run test:run`, `npm run lint`, and `node tests/browser/persistence-smoke.mjs` with the standard isolated Chrome verification services. The synthetic fixture contains actual observation shapes with varying dates, a legacy aggregate entry and a legacy session missing volume. It does not populate production storage.

All captures are under `docs/screenshots/milestone-13/`.

| Screenshot | Viewport |
| --- | --- |
| `progress-desktop.png` | 1440 × 900 |
| `progress-mobile.png` | 390 × 844 |
| `progress-tablet.png` | 768 × 1024 |
| `progress-small-mobile.png` | 320 × 568 |
| `progress-period-filtered.png` | 1440 × 900 |
| `exercise-performance-desktop.png` | 1440 × 900 |
| `exercise-performance-mobile.png` | 390 × 844 |
| `personal-records-desktop.png` | 1440 × 900 |
| `progress-empty.png` | 390 × 844 |
| `progress-legacy-data.png` | 1440 × 900 |

There is no storage schema change. Filters and insights are read-only. Preferences live in the mounted page. Physical devices, other browser engines and screen readers remain outside this verification run.
