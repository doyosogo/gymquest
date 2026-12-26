# Milestone 15 release readiness

The preflight started at `42f3ca5` with a clean worktree. The baseline passed 102 Vitest tests, lint, the production build, and the retained Chrome suite. See [Performance](../architecture/performance.md) for baseline and final measurements.

## Findings

| Severity | Finding | Resolution |
| --- | --- | --- |
| Critical advisory | The installed Vite development tooling was affected when exposed to the network. | Pinned Vite 8.1.7. The static client does not run the Vite dev server. |
| High advisory | Recharts depended on a vulnerable es-toolkit version. | Targeted override to es-toolkit 1.53.1. GymQuest does not call its template API. |
| Medium | Eager route, chart and catalog imports produced a 909.40 kB main script. | Deferred route and chart chunks, and removed the route animation dependency. |
| Medium | Tabs could show retry advice for a reward already saved elsewhere. | Reconciled the expected period against authoritative saved state under the lock. The second tab announces that the reward is claimed. Unrelated stale changes still ask for a review before retry. |
| Medium | Multiple completed sets pushed mobile numeric inputs below the main workout content. | Put current inputs and the rest timer ahead of the recorded-set list in DOM and reading order. Editing still focuses the reps field. |
| Medium | Enlarged text caused a mobile header overflow at 320 px. | Let the header controls wrap and constrain navigation label wrapping. |
| Low | The legacy About page retained blue panels and obsolete guidance. | Replaced its content with the shared visual primitives, navigation and browser-local data disclosure. |

The npm full and production-only audits returned zero advisories after the updates. The baseline reported one critical and one high in both views because the build plugin was marked production and pulled Vite as a peer. Tailwind's Vite plugin is now correctly classified as development tooling. The advisory results describe the audited lockfile at verification time. [Vite advisory](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) · [es-toolkit advisory](https://github.com/advisories/GHSA-mc5p-3gj7-h877)

A filename and literal-pattern scan inspected tracked text and reachable Git history without printing candidate values or reading local environment files. It detected no matching historical credential. The scan is heuristic and does not cover previous deployments, inaccessible Git objects, or every possible secret format. The loopback browser suite observed zero external HTTP(S) requests. Environment ignore checks covered the standard and suffixed filenames, including examples. Backup exports may contain private training data. Browser-local storage can be cleared or evicted and is not a cloud backup.

## Verification

Run `npm ci`, `npm run lint`, `npm run test:run`, `npm run build`, and `node --check tests/browser/persistence-smoke.mjs`. GitHub Actions runs the install, lint, test and build commands for push and pull request events with read-only repository permission and a Node 24 npm cache. It was parsed and checked locally. It has not run remotely.

For the browser suite, build into the isolated folder from the performance guide. Run the preview on loopback port 4177 and Vite dev on port 4178. Start headless Chrome with a fresh project-local profile and CDP port 9227. Run `node tests/browser/persistence-smoke.mjs`. The harness writes synthetic captures into `docs/screenshots/milestone-15/`. This procedure requires local Chrome and remains separate from CI.

Chrome 159 checked the Plan → Train → Review flow, individual-set edits, rest timer recovery, partial completion, personal records, claims and two-tab coordination. It checked legacy migration, backup export, malformed and unavailable storage, write failures and uncertain acknowledgements. It also checked browser history through lazy routes and the development StrictMode initialisation. The main routes were reviewed at 1920 × 1080, 1440 × 900, 1280 × 800, 1024 × 768, 768 × 1024, 390 × 844 and 320 × 568.

Accessibility checks covered landmarks, visible focus, labelled inputs, keyboard dialog and reward controls, reduced motion, named progress indicators, textual chart values, palette contrast, and mobile action clearance. The additional narrow-layout test enlarged the base text size to 150%. These checks do not establish WCAG conformance. Safari 18.6 WebDriver declined the session because remote automation was disabled. No system settings were changed. Firefox, screen readers, physical mobile keyboards and device safe areas remain unverified.

## Visual review and release decision

The two approved concepts and the genuine Milestones 05–14 captures informed the review. The main screens retain charcoal surfaces, lime actions, tabular values and consistent controls. Recovery retains its plain guidance and data export. The [Milestone 15 runtime captures](../screenshots/milestone-15/) use synthetic data.

The verified local build is suitable for the portfolio preparation milestone. A public launch still requires review of the older image assets, public image rights and privacy, checks on the actual hosting origin and route fallback, and further browser and device testing. Cross-tab write safety still depends on Web Locks or single-tab operation. Deployment and public screenshot selection are separate work.
