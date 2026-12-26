# Architecture overview

GymQuest is a React application served as static assets. LocalStorage suits its single-browser training workflow and lets users begin without registration or a server-side data store. That decision makes migration, verification and clear recovery behaviour part of the client’s responsibility.

```mermaid
flowchart TD
    Entry["main.jsx · React Router and PersistenceProvider"] --> Shell["App.jsx · AppShell and PersistenceStatus"]
    Shell --> Routes["Route components · shared UI primitives"]
    Routes --> Selectors["Analytics and progression selectors"]
    Routes -->|Mutation request and revision| Store["appStore.js · coordinated application operations"]
    Store -->|Published snapshot| Provider["PersistenceProvider · useSyncExternalStore"]
    Provider --> Routes
    Store --> Domain["Routine, active workout, timer and completion operations"]
    Store --> Repo["repository.js · validation and exact read-back"]
    Repo --> Model["model.js · v1 state and observation validation"]
    Repo --> Storage[("LocalStorage · active envelope and migration backup")]
    Repo --> Migration["migration.js · legacy preview and conversion"]
    Storage -->|Cross-tab storage events| Store
```

## Presentation and state

[The application shell](../../src/components/AppShell.jsx) provides desktop and mobile navigation, Workouts subnavigation and Local data access. The [route tree](../../src/App.jsx) keeps Dashboard eager and defers secondary routes. [PersistenceStatus](../../src/components/PersistenceStatus.jsx) gates route rendering during initialisation, legacy migration or recovery. The shared [UI primitives](../../src/components/ui/) cover controls, dialogs and status feedback.

[The provider](../../src/components/PersistenceProvider.jsx) exposes the [store](../../src/persistence/appStore.js) through React context and subscribes with `useSyncExternalStore`. Components keep transient form state locally. The store coordinates writes using an exclusive browser Web Lock where available, rereads saved state and compares revisions inside the lock. Storage events refresh other tabs. The fallback has weaker concurrent-write protection, so editing in one tab is recommended there.

## Persistence and migration

[The repository](../../src/persistence/repository.js) handles parsing, validation, writes and exact read-back. The [v1 model](../../src/persistence/model.js) validates templates, active and completed sessions, observations and progression. [Legacy migration](../../src/persistence/migration.js) prepares a preview, verifies a backup before cutover, and keeps original keys. Unsupported or corrupt data enters recovery with an export path. Imported aggregate observations and unresolved exercise identities can coexist with newer set-by-set history.

## Workout lifecycle

```mermaid
flowchart LR
    Routine["Saved routine and optional targets"] -->|Explicit start| Active["One active session · independent snapshot and stable ID"]
    Active -->|Verified set save| Sets["Logged individual sets"]
    Sets -->|Edit, remove or add| Active
    Sets -->|Confirm finish| Finish["Validate completion against saved observations"]
    Finish -->|One verified write| Saved["Completed history, personal records, streak and XP"]
    Finish -->|Same write| Clear["Clear active session"]
    Active -->|Confirmed discard| Discard["Clear active session without completion rewards"]
```

[Active workout operations](../../src/persistence/activeWorkout.js) persist saved sets and session controls. [Rest timer operations](../../src/persistence/restTimer.js) store time information and derive the displayed countdown without saving each tick. [Completion](../../src/persistence/completion.js) uses the workout ID to prevent duplicate history and XP. Partial workouts include the sets actually logged.

Dashboard and Progress derive metrics from completed observations. The views distinguish missing historical volume from a recorded zero load. Progress groups sessions and preserves exercise identities when computing trends. Weekly goals use local Sunday boundaries, require explicit claims, and recognise legacy claim markers.

## Documentation index

| Topic | Implementation notes |
| --- | --- |
| Data and security | [Persistence](persistence.md) · [Security](security.md) · [Public assets](../release/asset-provenance.md) |
| Training | [Active workouts](active-workout.md) · [Rest timer](rest-timer.md) · [Workout history](../design/workout-history.md) |
| Planning | [Routine management](../design/routine-management.md) · [Exercise library](../design/exercise-library.md) |
| Analytics and motivation | [Dashboard](../design/dashboard.md) · [Progress analytics](../design/progress-analytics.md) · [Progression](progression.md) · [Quests](../design/gamification.md) |
| UI and loading | [Design system](../design/design-system.md) · [Application shell](../design/application-shell.md) · [Performance](performance.md) |
| Modernisation and release | [MVP audit](../audit/01-repository-baseline.md) · [Modernisation strategy](../audit/02-modernisation-strategy.md) · [Case study](../case-study.md) · [Release checklist](../release/checklist.md) |

[Vitest tests](../../tests/) exercise the model, migration, store, set operations, clocks, analytics and failure paths. The [CDP browser harness](../../tests/browser/persistence-smoke.mjs) drives the production preview and checks StrictMode in the development build with isolated contexts and synthetic data. [Release readiness](../qa/release-readiness.md) records the environment, verified behaviour and limits.
