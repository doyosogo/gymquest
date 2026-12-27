# Production deployment plan

Phase A prepares the build and configuration locally. Phase B requires Victor's explicit approval of Vercel, the target account and project, and the deployment itself. No Vercel project was linked and no live URL was created in Phase A.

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

The [Milestone 16 CI run](https://github.com/doyosogo/gymquest/actions/runs/51946122441) completed successfully for `0df42c82dce2252edfa781ee8f2aad8aee77d45d`, including its `verify` job. The final deployment commit still needs its own CI result.

The local production build used the repository build script with an isolated output directory and was served using Vite preview. Chrome exercised fresh startup, direct routes, refresh, back/forward navigation, lazy charts, invalid workout IDs, migration and recovery, and the Plan → Train → Review workflow using synthetic browser data. The build asset scan found no legacy provider endpoint, credential variable name or synthetic test-fixture markers. The four removed files are absent from the build. Both npm audit modes reported zero advisories at verification time. The full retained Chrome suite, 103 Vitest tests, ESLint and the production build passed. Vite preview returned the app shell for 13 representative direct URLs, served JS, CSS and SVG with the expected types, and returned 404 for missing asset requests. All configured fields passed validation against the official Vercel property definitions. The build emitted 790.98 kB of JS and 40.26 kB of CSS raw, matching Milestone 15. Local route and configuration checks do not exercise Vercel’s hosted routing engine.

## Terminal procedure after approval

The Vercel CLI is not installed locally. Victor completes the login and project selection. Use the same confirmed CLI version for the deployment commands, and record its version. The example uses npm’s one-off CLI runner. It adds no application dependency.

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
