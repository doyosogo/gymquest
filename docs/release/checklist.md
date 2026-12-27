# Milestone 17 release checklist

## Verified production candidate

- [x] Confirm Victor's approval of GymQuest 2.0.0, free Vercel Hobby hosting, current licensing and asset exclusions.
- [x] Verify CI for the archived source commit `92dba138c50ec9b6594d7ab99da78a369b35ecc1`. [Passing CI run](https://github.com/doyosogo/gymquest/actions/runs/52186857623)
- [x] Confirm the Hobby scope and publish the archived application to the verified HTTPS origin. [Live demo](https://gymquest-psi.vercel.app)
- [x] Verify route rewrites, direct links and refresh, missing assets, JS/CSS/SVG types, lazy chunks and security headers.
- [x] Verify Plan → Train → Review, refresh recovery, timer restoration, history, analytics and duplicate reward protection in isolated Chrome.
- [x] Verify representative mobile and desktop sizes and capture production evidence using synthetic workouts.
- [x] Update the README demo link, deployment evidence and release notes. Record browser-local origin isolation and the test limits.

## Owner release steps

- [ ] Review and commit the documentation, screenshots and version metadata, then verify CI for that commit.
- [ ] If the release tag must identify the exact deployed source commit, deploy the final CI-passing tagged candidate and repeat the hosted smoke checks. The current production deployment predates the version metadata and documentation.
- [ ] Create the approved `v2.0.0` tag and GitHub release only after checking the target revision and deployment correspondence.
- [ ] Review historical asset rights before any future reuse. Keep designs and private exports out of deployment artefacts.

[Deployment evidence and rollback instructions](deployment.md) · [Release notes](release-notes.md) · [Asset provenance](asset-provenance.md)
