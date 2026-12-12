# GymQuest repository baseline

This is a historical Milestone 01 snapshot. See [current security and exercise integration](../architecture/security.md) for the Milestone 04 changes.

## Repository and tooling

Audited `/Users/godoysignature/Desktop/SE_Projects/gymquest` on macOS. Branch `main` tracked `origin/main` with no ahead/behind marker in local Git status. HEAD `c82f581e4481b5de796d4010486d9767ef2358a2` (2026-05-31, Initial GymQuest MVP) was the only commit in the inspected history. Sanitised remote `origin` is `https://github.com/doyosogo/gymquest.git`. No remote fetch was needed. The opening worktree had no tracked changes and two untracked concept PNGs under `docs/design-references/`. There was no root `AGENTS.md` before the audit.

Node.js 24.13.1 and npm 11.8.0. npm lockfile version 3. Existing modules sufficed. The four scripts match the earlier ZIP inventory exactly. There was no ZIP artifact available for a broader comparison.

| Script | Command |
| --- | --- |
| dev | `vite` |
| build | `vite build` |
| lint | `eslint .` |
| preview | `vite preview` |

| Area | Installed direct versions and usage |
| --- | --- |
| UI | React and React DOM 19.2.5, mounted by `src/main.jsx` in StrictMode. Local hooks and direct localStorage access provide state. |
| Routing | React Router DOM 7.14.2, BrowserRouter and NavLink. |
| Bundling | Vite 8.0.10, React plugin 6.0.1. Vite requires Node ^20.19 or >=22.12. ESLint also constrains supported Node versions (^20.19, ^22.13 or >=24). |
| Styling | Tailwind CSS and Tailwind Vite plugin 4.2.4. Tailwind import in `src/index.css`, inline utility classes throughout, empty `src/App.css`. PostCSS 8.5.12 and Autoprefixer 10.5.0 have no direct project configuration or imports. Confirm transitive/tooling roles before removal. |
| Charts and animation | Recharts 3.8.1 for dashboard bars. Framer Motion 12.38.0 for route transitions, page entrances and progress bars. Lucide React 1.12.0 has no current source imports. |
| Lint and editor | ESLint 10.2.1, @eslint/js 10.0.1, hooks 7.1.1, refresh 0.5.2, globals 17.5.0. React types 19.2.14 and React DOM types 19.2.3 are installed in a JSX project without TypeScript configuration. |
| Exercise integration | Native fetch and image requests to ExerciseDB on RapidAPI. No API client SDK. |

`index.html` loads `src/main.jsx`, which mounts `src/App.jsx`. `src/pages/` has seven route screens. `src/components/` contains Navbar and ExerciseModal. Shared code in `src/utils/` covers storage, exercise search, records, insights and quests. The navbar links to `/`, `/dashboard`, `/create-workout`, `/workout-log`, `/records`, `/achievements` and `/history`. There is no catch-all route. Production static hosting needs a BrowserRouter fallback for direct deep links. `vite.config.js` configures React and Tailwind only. No checked-in deployment, service worker, CI workflow, automated tests or test runner configuration was found. `eslint.config.js` checks browser JavaScript and JSX with recommended hooks and refresh rules.

`public/favicon.svg` is referenced by the entry HTML. No current references were found to `public/icons.svg`, `src/assets/hero.png`, `src/assets/react.svg` or `src/assets/vite.svg`. The README contains setup, a feature list, future ideas and seven older screenshots under `screenshots/` (Home, Dashboard, Create, Log, Records, Achievements and History). The two local concept images are product proposals. The new baseline captures below provide runtime evidence.

## Functional audit

Status codes follow the milestone rubric. **1** runtime-verified within the stated limits. **2** implemented in source. **3** partial. **4** placeholder or documented future feature. **5** absent. **6** external verification blocked.

| Feature | Status | Evidence and bounds |
| --- | --- | --- |
| Dashboard | 1 | `Dashboard.jsx` empty state and populated analytics rendered with synthetic history generated through the app. |
| Routine creation | 1 | `CreateWorkout.jsx#saveWorkout` saved a named plan selected through mocked search. The logger loaded it after navigation. Live catalog remains unverified. |
| Routine editing and deletion | 5 | No management interface or mutation path. |
| Exercise ordering | 3 | `addExercise` preserves insertion order. No reorder or remove controls. |
| Exercise search and filtering | 3 / 6 | `exerciseApi.js#searchExercises` does name lookup. `handleSearch` displays up to eight results. Mocked selection verified. No filters, pagination, local fallback or explicit no-results state. Live success unverified. |
| Instructions and demo media | 1 / 6 | `ExerciseModal.jsx` rendered synthetic instructions and closed. External image requests were blocked. Media availability and GIF format were unverified. |
| Start workout | 5 | Log route immediately shows forms for all routines. No start action or start timestamp. |
| Log exercises | 1 | `WorkoutLog.jsx#updateExerciseLog` accepted aggregate fields and saved one exercise per synthetic session. |
| Individual set logging | 5 | One sets/reps/weight triple per exercise. |
| Weight and reps | 3 | Positive integer and decimal sample loads verified. No integer/range/finite validation or unit choice. |
| Active workout state | 3 | Inputs held in component state. Refresh discarded an unsubmitted draft. Route unmount also discards it by source inspection. |
| Rest timer | 5 | No implementation. |
| Completion | 1 | `completeWorkout` appended three sessions, awarded XP and cleared the form. Failure and multi-tab handling incomplete. |
| History | 1 | `History.jsx` showed session snapshots and volume after navigation. Renders reverse insertion order. |
| Personal records | 1 | `prUtils.js` and `PersonalRecords.jsx` surfaced the synthetic best weight. Name collisions and invalid records remain possible. |
| Training volume | 1 | Sessions produced 600, 660 and 720 from 3 × 8 at 25, 27.5 and 30 kg. `insightUtils.js` totals and compares stored volume. |
| Progress charts | 1 | Two Recharts surfaces rendered. X-axis labels are session positions Q1–Q7 for the most recent seven appended sessions. |
| XP and levels | 1 | Three full single-exercise sessions earned 180 XP. Weekly reward brought it to 280 and dashboard displayed Level 3. |
| Quests | 1 | Three sessions enabled a 100 XP claim. Reward UI changed to Claimed. Calendar and concurrency edge cases remain. |
| Achievements | 1 | First-workout achievement rendered unlocked. Remaining thresholds inspected in source. |
| Streaks | 3 | Three same-day completions retained streak 1. Inactivity, daylight-saving and timezone behaviour need correction. |
| Settings | 5 | No settings or profile route. |
| Responsive navigation | 3 | Content has breakpoint grids. Headless mobile emulation measured a 390 px layout and 718 px horizontal scroll width. Shared desktop-style nav overflows. |
| Data persistence | 3 | Saved routine, completed history and aggregates survived document navigation. Drafts are volatile. Malformed JSON reproduced a runtime SyntaxError. |
| Accounts, cloud, social, leaderboards, AI, nutrition and native mobile | 4 | README future ideas. |

Dashboard counts come from stored values. Fixed rules include 100 XP per level, hardcoded title thresholds, 10 XP per logged exercise plus 50 XP for full completion, a three-workout weekly target, 100 XP reward and five achievement thresholds. The concept images contain illustrative profile, weekly goal (four), training time, progress percentages, recent sessions and records. The app has no data for training duration, scheduled workout, concept profile or concept settings/notification controls. No disabled stubs for those were found in the app. Save silently returns for empty name or no exercises. The README's responsive claim overstates mobile navigation, its logging claim should specify aggregate entries, and its GIF/setup claims depend on external API/media availability. The README's progress terminology should explain that charts reflect recent sessions rather than calendar trends. The new screenshots contain synthetic audit entries.

## Data and persistence

| Key | Existing representation |
| --- | --- |
| `workouts` | JSON array of `{id, name, exercises}`. Routine ID is epoch milliseconds from `Date.now()`. Entries retain the entire API exercise object including provider ID and any metadata returned. Within a routine, log inputs are indexed by routine ID and exercise position. |
| `completedWorkouts` | Append-only-by-UI JSON array with `id` (also epoch milliseconds), `workoutName`, `exercisesCompleted`, `totalExercises`, `loggedExercises`, `totalVolume`, `xpEarned`, `date` (ISO UTC completion instant). Logged exercise objects hold name, target, equipment, sets, reps, weight and volume. No template or provider link, start or duration. |
| `personalRecords` | JSON object keyed by exercise name. Fields include name, target, equipment, bestWeight, bestVolume and updatedAt (ISO). Weight and volume maxima may come from different sessions. Timestamp reflects the latest improvement to either. |
| `xp`, `streak` | Numeric strings read with `Number(...) || fallback`, usually zero. Level derives from total XP. |
| `lastWorkoutDate` | Local `toDateString()` value. Compared via local-midnight milliseconds divided by 24 hours. |
| `weeklyClaim-<year>-W<week>` | String `true` on claim. Week uses a local year/day calculation. Progress filters by Sunday local midnight onward, without an upper bound. |

Source anchors are `storage.js#getFromStorage`, `CreateWorkout.jsx#saveWorkout`, `WorkoutLog.jsx#completeWorkout`, `prUtils.js#updatePersonalRecords`, `insightUtils.js#getProgressInsights` and `questUtils.js`, under `src/`. Lists default to empty arrays and PRs to an empty object when storage is absent. The logger, history, records, charts and insights show empty states. Dashboard defaults to Level 1. Achievements are derived at render from totals, XP and streak and have no separate persisted unlock ledger. A streak-based unlock can relock. Streak remains stale until the next completion, and DST can upset 24-hour division. Year rollover can split the reward key from the Sunday window. History dates render in local locale and timezone.

History is a serialised snapshot assembled independently of the routine. There is no shared mutable reference to template objects. Future routine editing still needs explicit snapshot invariants. A set is currently a repeated aggregate count with one load and rep count. Volume is sets × reps × load, summed across logged exercises. PR volume measures one logged exercise aggregate, not per-set volume or combined same-exercise entries. The dashboard compares consecutive sessions even if their routines differ. Its XP chart excludes separately claimed bonus XP.

Truthiness checks raw strings, so typed zero passes alongside negatives and fractions, with no finite or domain checks and no distinction between unloaded work and a missing weight. Numeric coercion and invalid stored values can yield inconsistent totals. Name-based PRs can merge different exercises or fragment renamed ones. Timestamp IDs can collide. Duplicate exercise additions are allowed. Completion accepts partial logs and clears drafts for every routine. Separate XP, history, PR and streak writes can leave partial state if storage is full, blocked or corrupt. Repeated completion and concurrent tabs have no idempotency or coordination. Weekly claim also has two separate writes. JSON reads lack parsing guards, shape validation and migration. Valid JSON of the wrong shape can fail later. No backup, export, recovery or version marker exists. Data is scoped to origin and browser profile, and can be cleared or lost when the origin changes. There is no offline application cache.

## Security and privacy

- `.env` exists locally and is ignored. No tracked environment file or matching environment filename in reachable history was found. `.env.production` is unignored, while `*.local` covers local variants. Establish an environment ignore policy and use a tracked value-free example if environment setup remains needed.
- `src/utils/exerciseApi.js` sends `VITE_RAPIDAPI_KEY` from browser code in a request header. A configured Vite frontend embeds the credential in served client code. `src/components/ExerciseModal.jsx` also puts the same credential in the image URL, where it is visible in browser tools and may reach URL or service logging. Verify any prior publication with the owner and rotate or revoke if exposed. Avoid shipping a reusable credential. The existing dev server was not used because its credential configuration was unknown. No values or user browser data were accessed for smoke verification.
- The name lookup interpolates user text into a fixed provider path without component encoding. The modal also interpolates provider exercise ID. Provider requests disclose the search term or exercise ID and network metadata. Validate/encode parameters and check licensing, terms, usage limits and media provenance before public distribution. No credential was sent during smoke testing.
- Filename-only tracked and reachable-history scans looked for RapidAPI markers, private-key headers and common token formats. Hits for the targeted patterns point to README setup and the two client integration files. No matching literal credential was identified within that scan's scope. This is a heuristic, with no claim about deleted/unreachable objects, arbitrary secrets or existing deployments.
- No built-in user identity fields or bundled workout history were found. Local training data is readable by same-origin scripts and anyone with access to the browser profile. Newly captured screens use synthetic data. The pre-existing concepts contain a personal-name label and a profile likeness. Treat them as internal design references pending publication approval. Existing README attribution is intentional project metadata. Older image assets were inventoried and were outside the scope of an exhaustive privacy or licensing review.
- The full npm advisory report flagged 15 dependency entries (1 critical, 9 high, 4 moderate, 1 low). Critical transitive `cross-spawn`; direct entries include high `vite`, `react-router-dom` and `postcss`, plus moderate `eslint`. Tooling, transitive dependency paths and static client exposure differ. Validate applicability and plan approved, targeted updates before public release. [Vite advisory example](https://github.com/advisories/GHSA-v6wh-96g9-6wxw) · [React Router advisory example](https://github.com/advisories/GHSA-8x6r-g9mw-2r78) · [cross-spawn advisory example](https://github.com/advisories/GHSA-m6qr-m48x-3xhh)

## Verification

| Command | Result |
| --- | --- |
| `node -v`, `npm -v`, `npm ls --depth=0` | Exit 0 each. Existing versions above, plus five npm-reported extraneous WASM-related packages. No install. |
| `npm run lint` | Exit 1. Five pre-existing `react-hooks/set-state-in-effect` errors across Achievements, Dashboard, History, PersonalRecords and WorkoutLog. One pre-existing hooks purity diagnostic on `Date.now()` in the workout completion handler. |
| `npm run build -- --mode audit --outDir .gymquest-audit-build` | Exit 0. JS 723.32 kB minified / 221.46 kB gzip, over Vite's 500 kB chunk warning threshold. Temporary output removed. |
| `VITE_RAPIDAPI_KEY= npm run build -- --mode audit --outDir .gymquest-audit-runtime/build` | Exit 0. Same chunk warning, 723.28 kB JS. Used for smoke. |
| `VITE_RAPIDAPI_KEY= npm run preview -- --host 127.0.0.1 --port 4177 --strictPort --outDir .gymquest-audit-runtime/build` | First attempt exit 1 (sandbox denied bind). Approved local launch served the smoke test. |
| `npm audit --omit=dev --json` | Initial restricted run returned no usable report. |
| `npm audit --json --fetch-retries=0 --fetch-timeout=5000 --cache "$PWD/.gymquest-audit-runtime/npm-cache"` | Approved registry run returned the 15-entry advisory report. Advisory command and subsequent summariser ran in one shell. The summariser exited 0 and the advisory subprocess exit was not captured separately. |
| `node .gymquest-audit-runtime/smoke.mjs` | Exit 0. Node used Chrome DevTools Protocol with a fresh repository-local headless profile and external RapidAPI requests blocked. Script and profile were temporary. |
| Automated test suite | No script, tests or runner found. Smoke was a one-off check. |

Smoke opened dashboard, routine creation, logger, history, records and achievements. It checked the empty dashboard, mocked text instructions and plan creation, discarded draft on refresh, three completed sessions and downstream output, a weekly reward, two chart surfaces, layout overflow and a deliberate malformed-JSON crash in synthetic storage. No runtime exceptions were reported before injecting that malformed value. Landing-page interactions, keyboard/screen-reader workflows, on-device rendering, timezone boundaries, multi-tab writes, public hosting and live API/media remain unverified.

## Visual audit and screenshots

Inspected both `docs/design-references/` PNGs. Desktop currently uses a full-width top nav, blue radial backdrop, translucent slate surfaces, system sans type, several rounding sizes and yellow/green/blue controls. The concept uses a dedicated desktop sidebar and a near-black matte hierarchy with lime actions, a double-slash mark and restrained monochrome imagery. Its lead action is today's workout. Current dashboard leads with avatar, level, streak and quest. The concept instead foregrounds training and groups recent sessions, records and progress into compact blocks.

Mobile currently stacks cards and retains the full top nav. Emulation visibly shrinks the content and exposes blank overflow. The concept uses bottom navigation and a focused session view with labeled set rows, a prominent log action, timer and next exercise. Current logging is an aggregate form with placeholders and browser alerts. Modal needs accessible dialog semantics, keyboard dismissal, focus management and error presentation. Prioritise navigational landmarks, explicit labels, visible focus, sufficient contrast and target sizes, reduced motion and chart text equivalents. A full accessibility assessment remains pending. Original double-slash branding and appropriately licensed or original mountain and training imagery are separate asset work. See the proposed design strategy in the companion document.

Genuine viewport captures from the synthetic smoke test. Routine creation is the available planning screen.

- [Desktop dashboard](../screenshots/baseline/desktop-dashboard.png) · 1440 × 1100
- [Mobile dashboard](../screenshots/baseline/mobile-dashboard.png) · 390 × 844
- [Desktop routine creation](../screenshots/baseline/desktop-routine-creation.png) · 1440 × 1100
- [Desktop workout logging](../screenshots/baseline/desktop-workout-logging.png) · 1440 × 1100
