# GymQuest engineering case study

## From prototype to training tool

The original MVP linked routine creation, aggregate workout logging, personal records and XP. Saving a workout wrote history, records and progression to separate LocalStorage keys. An interrupted write could leave them out of step. The mobile layout overflowed in emulation, exercise discovery depended on a browser-exposed third-party credential, and the project had a manual smoke check and no automated test suite. [Original repository audit](audit/01-repository-baseline.md)

GymQuest retained its local-first model because its core job is tracking one person’s training on one device. A static app avoids account setup and storing training data on a server. The design concentrates on **Plan → Train → Review**, with desktop navigation for browsing and a focused mobile workspace that keeps set entry and the rest timer close to the logging action.

## Data integrity and recovery

An editable routine, active session and completed workout are separate records. Changing a routine cannot retroactively change its history. Legacy migration previews data and verifies a backup before cutover. Aggregate records keep the observations they originally captured, even when individual-set details are unavailable.

The store rereads the latest revision and verifies the saved data before acknowledging a write. Web Locks serialise cooperating tabs where available. Completion saves history and progression together and uses a stable session ID to prevent duplicate workout rewards. Weekly claims use the local Sunday period and recognise older claim markers. Saved sessions recover after refresh, and timer deadlines persist without saving each countdown tick.

Progress derives metrics from completed workouts. It keeps ambiguous historical names separate from resolved exercise IDs and distinguishes a zero-load set from an unknown historical load.

## Measured results

| Measure | Before | Verified result |
| --- | --- | --- |
| Automated tests | Original MVP had no runner or suite | 103 Vitest tests across 12 files, plus a separate Chrome regression suite |
| Responsive layout | Original audit found mobile overflow in emulation | Milestone 15 verified representative routes from 320 × 568 to 1920 × 1080 without horizontal overflow |
| Empty Dashboard JavaScript | Milestone 14, 909.40 kB raw / 276.46 kB gzip | 357.89 kB raw / 114.41 kB gzip |
| Dashboard with session chart | Milestone 14, 909.40 kB raw / 276.46 kB gzip | 668.46 kB raw / 207.38 kB gzip |
| Largest JavaScript chunk | Milestone 14, 909.40 kB raw / 276.46 kB gzip | 339.43 kB raw / 107.28 kB gzip |
| npm advisories | Original audit reported 15 entries. Milestone 15 preflight reported two | Milestone 15 full and production-only audits reported zero after targeted updates |

Bundle comparisons use the same per-file gzip method. Lazy routes deferred the catalog and analytics code. Measuring Dashboard with and without its chart showed how much the chart still costs. Removing the route animation dependency reduced the total generated JavaScript as well. [Performance measurements](architecture/performance.md)

A bundled text-first catalog removed the exercise API credential requirement. Tests cover legacy migration, corrupt state, failed writes, refresh recovery and competing weekly claims. Browser verification covered keyboard flows, focus, text enlargement and labelled controls. The advisory count describes the lockfile at verification time. [Security review](architecture/security.md) · [Verification evidence](qa/release-readiness.md)

## Trade-offs

Browser-local data can be cleared or lost with the profile, and origin changes affect which data is available. Export remains important, and cross-tab write safety depends on Web Locks or single-tab operation. Coordinated mutations still read and validate the full saved snapshot. Physical devices, Safari and assistive technologies remain unverified. [Architecture overview](architecture/overview.md)
