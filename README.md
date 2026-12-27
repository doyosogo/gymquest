# GymQuest

**Plan → Train → Review**

GymQuest is a local-first strength-training tracker. Build routines, log individual sets on your phone, and review training history and progress. Workout data stays in your browser, so you can start without an account or an exercise API credential.

![React 19](https://img.shields.io/badge/React-19-202320) ![Vite 8](https://img.shields.io/badge/Vite-8-202320) ![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-202320) [![GitHub Actions CI](https://github.com/doyosogo/gymquest/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/doyosogo/gymquest/actions/workflows/ci.yml)

![Desktop Dashboard showing the next routine, weekly goal, session volume, recent workouts and personal records](docs/screenshots/showcase/dashboard-desktop.webp)

**[Open the live demo](https://gymquest-psi.vercel.app)** · [Run locally](#run-locally) · [Engineering case study](docs/case-study.md) · [Architecture](docs/architecture/overview.md)

## What you can do

- **Plan** — Search 171 bundled exercises by name, muscle group or equipment. Create, edit and duplicate routines and set optional targets for sets, reps and load.
- **Train** — Log individual sets, check the rest timer, and resume an unfinished workout after a refresh. The focused mobile workspace keeps the logging action within reach.
- **Review** — See a completion summary, search workout history, and explore training consistency, volume, exercise trends and personal records.
- **Stay consistent** — Track a local-week training goal, claim eligible XP, and review streaks and achievements.

## Application gallery

These are genuine runtime captures using synthetic training data. Open an image to see the full-size capture.

| Plan | Train | Review |
| --- | --- | --- |
| [![Routine editor with ordered exercises and target fields](docs/screenshots/showcase/routine-editor.webp)](docs/screenshots/showcase/routine-editor.webp) | [![Desktop workout logger with set inputs and session overview](docs/screenshots/showcase/workout-desktop.webp)](docs/screenshots/showcase/workout-desktop.webp) | [![Workout summary with logged sets, volume and earned XP](docs/screenshots/showcase/workout-summary.webp)](docs/screenshots/showcase/workout-summary.webp) |

| Mobile Dashboard | Focused mobile workout |
| --- | --- |
| [<img src="docs/screenshots/showcase/dashboard-mobile.webp" alt="Mobile Dashboard with workout action, weekly goal and bottom navigation" width="230">](docs/screenshots/showcase/dashboard-mobile.webp) | [<img src="docs/screenshots/showcase/workout-mobile.webp" alt="Focused mobile workout showing rep and load fields, rest timer and sticky log action" width="230">](docs/screenshots/showcase/workout-mobile.webp) |

[Progress analytics](docs/screenshots/showcase/progress.webp) · [Quests and achievements](docs/screenshots/showcase/quests.webp) · [Image provenance](docs/release/asset-provenance.md)

## Engineering highlights

- **A verified persistence boundary.** A versioned LocalStorage envelope preserves independent routine and workout snapshots. Migration previews legacy data and verifies a backup before saving the upgraded state.
- **Repeat-safe completion and rewards.** Stable IDs, revision checks and Web Locks where available coordinate saves. Completion and its rewards are saved together. A retry checks what the browser already stored.
- **Session recovery.** Saved sets, session state and timer timestamps survive refresh. A running timer derives its remaining duration from timestamps.
- **Measured loading improvements.** Empty Dashboard JavaScript dropped from 909.40 to 357.89 kB raw. A populated Dashboard with a rendered chart fetches 668.46 kB raw. [Measurement method and trade-offs](docs/architecture/performance.md)

**Stack:** React 19, React Router 7, Vite 8, Tailwind CSS 4, Lucide React and Recharts. Vitest, ESLint and GitHub Actions cover repeatable checks. The browser owns all workout storage.

## Run locally

Use **Node.js 24** and npm. From a local checkout:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`. No account, environment file, API key or paid service is required.

1. Open **Plans**, browse the **Exercise Library**, and create a routine with one or more exercises.
2. Open its workout and select **Start workout**. Enter reps and load, then select **Log set**. Use the rest timer between sets.
3. Select **Finish workout** and confirm. Open **History** to revisit the saved session, **Progress** to review the recorded totals, and **Quests** to see goal and achievement progress.

A fresh browser starts with empty training data. The browser regression harness sets up synthetic data in isolated Chrome contexts for repeatability.

## Verification

```sh
npm run lint
npm run test:run
npm run build
npm run preview
```

`npm run preview` serves the local production build for inspection. The automated suite has **103 tests across 12 files**. GitHub Actions runs lint, tests and build after a lockfile install. The separate [Chrome regression procedure](docs/qa/release-readiness.md#verification) covers complete workflows, legacy recovery and coordinated writes.

## Data and limitations

Data is tied to the browser profile and site origin. Clearing site data can remove workouts and the local migration backup. Open **Local data** to export a copy and keep it private, as it can include training history. Exports are for recovery and inspection. Import and restore are outside the current UI.

GymQuest has no server-side account or cross-device sync. A fresh offline launch is outside the current design. When Web Locks are unavailable, use a single tab for edits. Saved workout state survives refresh, while unsubmitted input can be lost when leaving the page. Chrome was verified at desktop and mobile viewport sizes. Physical devices and Safari remain unverified.

## Documentation

- [Architecture and technical documentation index](docs/architecture/overview.md)
- [Modernisation case study](docs/case-study.md)
- [QA and release readiness](docs/qa/release-readiness.md)
- [Release preparation checklist](docs/release/checklist.md)

**Victor Godoy** · [GitHub](https://github.com/doyosogo) · [Project](https://github.com/doyosogo/gymquest) · [Portfolio](https://doyosogo.github.io/interactive_portfolio/)
