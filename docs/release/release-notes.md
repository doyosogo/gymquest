# GymQuest 2.0.0 release notes

Victor approved **2.0.0**. The verified production demo runs the application from commit `92dba138c50ec9b6594d7ab99da78a369b35ecc1`. The release documentation and package version update follow that deployment. The Git tag and GitHub release remain pending. [Live demo](https://gymquest-psi.vercel.app) · [Deployment evidence](deployment.md)

## Plan, train and review

- Create, edit and duplicate routines with optional set, rep and load targets. Browse 171 bundled exercises without an external exercise API credential.
- Log individual sets in a focused mobile workspace. Resume saved workouts after refresh and carry rest timer state across reloads.
- Review a completion summary, search workout history and explore training consistency, volume and personal records.
- Follow a local-week training goal and claim eligible XP. Review current streak and achievement eligibility.

## Engineering changes

- Versioned browser-local storage separates routine templates, active sessions and completed snapshots. Legacy migration previews the changes and verifies a backup before cutover.
- Coordinated writes, revision checks and stable IDs protect completion and reward integrity. Historical aggregate observations remain readable alongside individual sets.
- The responsive interface uses shared charcoal-and-lime components across desktop and mobile.
- Route and chart splitting reduced empty Dashboard JavaScript from 909.40 kB to 357.89 kB raw. The largest emitted JavaScript chunk is 339.43 kB raw. [Performance measurements](../architecture/performance.md)
- Verification includes 103 automated tests across 12 files, ESLint, production build checks and an isolated Chrome regression suite. GitHub Actions runs the lockfile install, lint, tests and build.

## Known limitations

Training data belongs to the browser profile and origin. Export supports recovery and inspection. Imports and cross-device sync are outside the current app. Use one tab for edits when Web Locks are unavailable. Unsubmitted workout inputs can be lost when leaving a page. Physical-device, Safari and assistive-technology coverage remains limited. See [deployment verification](deployment.md) for the remaining public release checks.
