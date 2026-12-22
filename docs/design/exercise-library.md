# Exercise Library

The local catalog contains 171 movements, including all 35 originally shipped IDs. Its 14 primary groups cover chest, back, shoulders, biceps, triceps, forearms, quadriceps, hamstrings, glutes, calves, adductors, tibialis, core and full body. The 26 equipment types cover common free weights, machines, cables, bands, bodyweight, gym accessories and conditioning equipment.

## Data and provenance

`src/data/exercises.js` assembles the original rows and `src/data/exerciseExpansion.js` contains the additions. Each row has a stable slug, name, primary group, equipment, movement pattern, two original text instructions, aliases and optional secondary groups. Persisted catalog IDs use `local:<slug>`. Names are presentation. Keep a slug stable when revising copy or classification.

Primary groups describe a useful planning category. They are not an exhaustive account of muscle recruitment. Equipment names group related setups. For example, leg press and pec deck use Machine, while Smith machine has its own filter. Secondary groups are shown where reliable and do not affect primary filtering. The cues were authored for GymQuest from general exercise knowledge. The catalog includes no redistributed provider text, images, demonstration URLs or medical claims.

## Search and interaction

Search normalises case, punctuation and repeated whitespace. Ranking prefers exact names, exact aliases, name prefixes, name substrings, all terms in a name, then partial and all-term aliases. Results within a rank sort alphabetically with ID as a stable tie-breaker. Primary muscle and equipment filters are exact and combine with the submitted search using AND. Clear filters restores unfiltered browsing. Counts refer to all matches. Show more adds 18 items in the library or six in the picker.

Plans links to `/exercises`, which supports direct entry and browser history. Plans remains active and the shell retains five primary destinations. The editor uses the same discovery controls in context. Opening details or changing filters keeps the draft intact. Repeated adds create separate entry IDs with independent prescriptions. A result shows how many instances were added.

Details reuse the existing native dialog with a title, visible focus, Escape dismissal and opener restoration. Legacy fields render when available and external media URLs stay out of the details. Original provider IDs, legacy metadata, prescriptions and historical records remain unchanged. Catalog classification updates do not rewrite storage or automatically link records by name.

## Verification

Run `npm run test:run`, `npm run lint`, and `node tests/browser/persistence-smoke.mjs` with loopback preview on 4177, development on 4178 and isolated headless Chrome on 9227. The suite uses synthetic storage. It measures seven widths and checks search, joined filters, route history, keyboard details, editor drafts, repeated instances and saved prescriptions.

| Capture under `docs/screenshots/milestone-09/` | Viewport |
| --- | --- |
| `exercise-library-desktop.png` | 1440 × 900 |
| `exercise-library-mobile.png` | 390 × 844 |
| `exercise-library-filtered-desktop.png` | 1440 × 900 |
| `exercise-library-filtered-mobile.png` | 390 × 844 |
| `exercise-detail-desktop.png` | 1440 × 900 |
| `exercise-detail-mobile.png` | 390 × 844 |
| `routine-exercise-picker-desktop.png` | 1440 × 900 |
| `routine-exercise-picker-mobile.png` | 390 × 844 |
| `exercise-library-small-mobile.png` | 320 × 568 |
| `exercise-library-empty-results.png` | 320 × 568 |

Search uses aliases and token matching without typo correction. The catalog and instructions work locally after the app assets load. There is no offline launch caching. Verification covers headless Chrome and does not establish physical-device, screen-reader or cross-browser conformance.
