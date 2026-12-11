# GymQuest project instructions

Victor is the product director. Work on one approved milestone at a time and keep changes within its agreed scope. Obtain Victor's approval for major product or architectural decisions, including framework changes, backend services, authentication, storage changes and paid services. Inspect the local repository as the source of truth.

- Work inside the approved project directory using macOS-compatible terminal commands and files. Terminal-driven browser automation is permitted. Desktop and browser GUI control are outside the workflow.
- Inspect Git status before editing. Preserve unrelated work. If existing changes conflict with the milestone, report the conflict before editing affected files. Leave commits, pushes, releases and deployments to the owner. Ask before changing branches and leave remotes intact.
- Protect secrets and personal information in files, commands, screenshots and reports. Keep environment file contents out of output. Use isolated browser profiles and synthetic data for tests, public demos and screenshots.
- Treat storage changes as user-data changes. Plan versioning, validation, backup, recovery and rollback before migration. Protect legacy data and test malformed input, repeated migration, interrupted writes and upgrade behaviour with synthetic fixtures.
- Prefer meaningful behavioural tests for planning, logging, recovery, completion and analytics. Check the supported workflow through normal entry points. Run existing checks and distinguish pre-existing failures, regressions and unverified behaviour.
- Implement responsive, accessible controls and navigation. Verify changed screens against the approved references under `docs/design-references/` at desktop and mobile widths. Use genuine runtime images as verification evidence.
- Keep README claims aligned with implemented, verified behaviour and clearly state setup requirements. Identify external blockers and remaining limitations in the milestone report.
- Stop after verifying and reporting the approved milestone. Begin further implementation only after the next milestone is approved.
