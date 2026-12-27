# Production deployment plan

GymQuest is live on the approved Vercel Hobby scope. [Production demo](https://gymquest-psi.vercel.app)

## Verified production deployment

| Item | Evidence |
| --- | --- |
| Project and scope | `doyosogo/gymquest`, Hobby before and after deployment |
| Archived source | `92dba138c50ec9b6594d7ab99da78a369b35ecc1` |
| Exact candidate CI | `verify` passed. [Run 52186857623](https://github.com/doyosogo/gymquest/actions/runs/52186857623) |
| Deployment | `dpl_3rCfuqTZqv4KWfCEAo6x7c7fbJ2q`, production, Ready. [Vercel deployment](https://vercel.com/doyosogo/gymquest/3rCfuqTZqv4KWfCEAo6x7c7fbJ2q) |
| Immutable deployment URL | `https://gymquest-j8u9ykitt-doyosogo.vercel.app` |
| Build | `npm ci` and Vite production build succeeded. Local Vercel CLI 69.10.0 |
| Published alias | [gymquest-psi.vercel.app](https://gymquest-psi.vercel.app) |

The source came from a Git archive whose embedded commit ID matched the approved candidate. The Vercel metadata filter returned this production deployment for the same SHA. The subsequent README, documentation and 2.0.0 package metadata update is separate from that SHA. Local builds of the archived candidate and the final documentation/version worktree produced byte-identical output. Check CI for the final commit and redeploy it if the release tag must identify the exact hosted source.

## Hosted verification

All 13 representative route URLs returned the app shell over HTTPS with `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. JS, CSS, SVG and lazy chunks returned the expected MIME types. Missing assets, the removed sprite, an unrelated URL and excluded test and design files returned 404. An invalid workout ID on a known route reached the app’s unavailable state.

An isolated Chrome run of the full retained regression used the production alias for app workflows and loopback for the development-only checks. It verified fresh startup, exercise discovery, routine creation and target edits, individual-set logging, refresh and timer recovery, completion, History, Progress, Quests and duplicate reward protection. The suite found no uncaught exceptions or unexpected HTTP(S) requests. A separate eight-route production pass recorded no browser console errors. No real browser data was used.

Verified viewport coverage included 1440 × 900, 768 × 1024, 390 × 844 and 320 × 568. Physical devices, Safari and assistive technologies remain unverified. Training data is browser- and origin-local. Localhost workouts do not appear on the production origin.

| Capture | Viewport |
| --- | --- |
| [Dashboard desktop](../screenshots/production/dashboard-desktop.png) | 1440 × 900 |
| [Dashboard mobile](../screenshots/production/dashboard-mobile.png) | 390 × 844 |
| [Active workout mobile](../screenshots/production/active-workout-mobile.png) | 390 × 844 |
| [Active workout small mobile](../screenshots/production/active-workout-small-mobile.png) | 320 × 568 |
| [Workout summary](../screenshots/production/workout-summary.png) | 1440 × 900 |
| [Progress desktop](../screenshots/production/progress-desktop.png) | 1440 × 900 |

## Candidate settings

| Setting | Value |
| --- | --- |
| Proposed host | Vercel, on an approved no-cost plan and its assigned HTTPS origin |
| Project root | Repository root. The application expects to be served at the origin root |
| Framework | Vite |
| Node.js | 24.x, declared in the package manifest and matched by CI |
| Install | `npm ci` |
| Build | `npm run build` |
| Published directory | `dist` |
| App environment variables | None. No ExerciseDB credential, account or backend service |

[`vercel.json`](../../vercel.json) rewrites the 12 non-root React Router path shapes to `/index.html`, including routine edits and history details. The root uses the built index directly. Rewrites leave asset paths and unknown routes outside the fallback. An unknown routine or workout ID on a known route reaches the app’s own unavailable state. Recovery is an application state and can appear on a regular route. Keep the rewrite list aligned with the app route table when adding routes.

The hosting configuration sends `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. Their deployed delivery, HTTPS, content types and 404 handling remain Phase B checks. [Vercel SPA guidance](https://vercel.com/docs/frameworks/frontend/vite) · [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-json) · [Vercel Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

## Assets and data

The shipped favicon and bundled Dashboard ridge are original GymQuest assets. The unused legacy public icon sprite and three unused starter images were removed from the current tree. They remain reachable in history. The proposed CLI upload excludes documentation, historical screenshots and test fixtures via [`.vercelignore`](../../.vercelignore). These exclusions do not change visibility on GitHub. Confirm rights before reusing historical imagery or adding it to any public release artefact. A missing project licence does not by itself prevent an owner from deploying code and assets they have rights to publish. Public source visibility does not grant general reuse permission. The project licensing decision remains with Victor. [Asset review](asset-provenance.md) · [GitHub licensing guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)

LocalStorage belongs to a browser profile and origin. Workouts saved on localhost, a Vercel deployment URL or a different alias are distinct. The production origin starts empty in a fresh profile. Local data export remains available for recovery and inspection. Import, cross-origin transfer and cloud backup are outside the application. Export files may contain private training data. [Persistence](../architecture/persistence.md) · [Security](../architecture/security.md)

## Phase A verification

The [Milestone 16 CI run](https://github.com/doyosogo/gymquest/actions/runs/51946122441) completed successfully for `0df42c82dce2252edfa781ee8f2aad8aee77d45d`, including its `verify` job. This is historical Phase A evidence. The live candidate CI is recorded above.

The local production build used the repository build script with an isolated output directory and was served using Vite preview. Chrome exercised fresh startup, direct routes, refresh, back/forward navigation, lazy charts, invalid workout IDs, migration and recovery, and the Plan → Train → Review workflow using synthetic browser data. The build asset scan found no legacy provider endpoint, credential variable name or synthetic test-fixture markers. The four removed files are absent from the build. Both npm audit modes reported zero advisories at verification time. The full retained Chrome suite, 103 Vitest tests, ESLint and the production build passed. Vite preview returned the app shell for 13 representative direct URLs, served JS, CSS and SVG with the expected types, and returned 404 for missing asset requests. All configured fields passed validation against the official Vercel property definitions. The build emitted 790.98 kB of JS and 40.26 kB of CSS raw, matching Milestone 15. Local route and configuration checks do not exercise Vercel’s hosted routing engine.

## Repeating the terminal deployment after approval

The deployment used a one-off Vercel CLI invocation. Victor completed login, and the approved project was linked inside the temporary archive directory. Use the same confirmed CLI version for the deployment commands, and record its version. The example uses npm’s one-off CLI runner. It adds no application dependency.

From the GymQuest checkout, after the final changes have been committed and CI has passed, export the approved commit into a project-local temporary directory. Run this in a POSIX shell that supports `pipefail` such as zsh.

```sh
(
  set -e
  set -o pipefail
  release_sha=$(git rev-parse --verify HEAD)
  test -z "$(git status --porcelain)"
  mkdir -p .vercel
  candidate=$(mktemp -d "$PWD/.vercel/release.XXXXXX")
  git archive "$release_sha" | tar -x -C "$candidate"
  printf 'Candidate: %s\nCommit: %s\n' "$candidate" "$release_sha"
)
```

In the same checkout, set `candidate` and `release_sha` to those printed values. Choose the CLI version from the version check and use it in all subsequent commands. Do not run the deployment command until Victor approves the linked target. A first deployment on a new project may be production even without the production flag.

```sh
npx --yes vercel@latest --version
npx --yes "vercel@$vercel_version" login
npx --yes "vercel@$vercel_version" link --cwd "$candidate"
npx --yes "vercel@$vercel_version" deploy --cwd "$candidate" --prod --logs --meta "gymquestSourceCommit=$release_sha"
npx --yes "vercel@$vercel_version" inspect "$deployment_url" --cwd "$candidate"
```

Victor completes authentication without sharing credentials. Confirm the account, no-cost plan, linked project and root before upload. Use the actual URL returned by Vercel for `deployment_url`. Record the build log, immutable deployment URL or ID, production alias and archived commit SHA together. The metadata records the revision associated with the archived source. Check the recorded revision, build readiness and actual HTTPS production alias before linking it in the README. [CLI deployment](https://vercel.com/docs/cli/deploying-from-cli) · [Deployment metadata](https://vercel.com/docs/cli/deploy#meta)

## Production acceptance and rollback

- Verify the final commit's CI, successful hosting build, deployment identity and production HTTPS URL.
- Open and refresh direct routes and test back/forward navigation. Confirm the JS, CSS, SVGs and lazy chunks use the expected content types. Confirm unknown paths and missing assets return appropriate responses.
- Start in an isolated profile. Create a synthetic routine, log individual sets, refresh and resume, recover the timer and finish. Verify History, Progress and Quests. Confirm a weekly reward can only be claimed once.
- Check persistence across refresh on the exact published origin. Review representative mobile sizes, console errors and external requests. Capture genuine production screenshots.
- Once verified, propose updating the README demo link and publishing the approved release notes.

If a later deployment regresses and an eligible previous production deployment exists, request approval, run `vercel rollback` with its verified URL or ID and recheck the alias. A first deployment has no previous production target, so use an approved corrective deployment or leave it out of the portfolio pending remediation. Hosting rollback cannot revert browser-local data. Check model compatibility and retain exports before any rollback that could affect storage. [Vercel rollback](https://vercel.com/docs/cli/rollback)
