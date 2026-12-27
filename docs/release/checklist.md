# Milestone 17 release preparation

Use this checklist after approving the portfolio documentation. Hosting, publishing and release creation require separate approval.

The [Milestone 16 CI run](https://github.com/doyosogo/gymquest/actions/runs/51946122441) passed for commit `0df42c82dce2252edfa781ee8f2aad8aee77d45d`. The release candidate still needs its own check.

## Before deployment

- [ ] Verify the GitHub Actions result for the exact release candidate commit and record its run URL.
- [ ] Approve the proposed Vercel no-cost deployment and its HTTPS origin. The prepared build expects the origin root.
- [ ] Review public asset provenance and repository licence decisions with Victor. The unused public sprite was removed from the release inputs. Keep design concepts and private exports outside the deployment.
- [ ] Build from the committed lockfile using Node.js 24. Check dependency advisories on the release lockfile.
- [ ] Verify the prepared app-route rewrites on the real host. Confirm static and missing asset requests receive appropriate responses.
- [ ] Agree on the version and release notes. Record changes, known limitations and relevant upgrade guidance.

## On the approved host

- [ ] Verify production assets, icons, lazy route chunks and subpath references. Check for unexpected network requests and confirm the app requires no API credential.
- [ ] Open and refresh direct links to Dashboard, Plans, Progress and a saved workout detail in the verification profile. Test browser history through deferred routes.
- [ ] Use an isolated profile and synthetic workouts to run Plan → Train → Review. Confirm local persistence on that origin, including resuming a workout after refresh and claiming an eligible weekly reward once.
- [ ] Verify export and recovery without moving private training records into the public demo. Explain that the new origin has separate browser storage.
- [ ] Record representative desktop and mobile results, untested engines and devices, and the Web Locks fallback.
- [ ] Confirm the final URL before adding a live demo link to the README. Publish a GitHub release only with approval.

See the [deployment procedure](deployment.md) and [draft release notes](release-notes.md). See [release readiness](../qa/release-readiness.md) for the local baseline and [asset provenance](asset-provenance.md) for publication decisions.
