# Public asset provenance

The showcase uses eight runtime captures from the [Milestone 15 verification set](../screenshots/milestone-15/). Chrome used synthetic training fixtures in an isolated browser profile. The selected captures were inspected for visible private information, credentials, debugging UI and unrelated messages. They retain their full viewports and decoded RGB pixels. Lossless WebP encoding reduced the total from 771,865 to 272,462 bytes. The copies contain no EXIF, XMP or ICC metadata.

| Showcase file | Source PNG under docs/screenshots/milestone-15/ | Viewport |
| --- | --- | --- |
| [dashboard-desktop.webp](../screenshots/showcase/dashboard-desktop.webp) | dashboard-desktop.png | 1440 × 900 |
| [dashboard-mobile.webp](../screenshots/showcase/dashboard-mobile.webp) | dashboard-mobile.png | 390 × 844 |
| [routine-editor.webp](../screenshots/showcase/routine-editor.webp) | routine-editor-desktop.png | 1440 × 900 |
| [workout-desktop.webp](../screenshots/showcase/workout-desktop.webp) | active-workout-desktop.png | 1440 × 900 |
| [workout-mobile.webp](../screenshots/showcase/workout-mobile.webp) | active-workout-mobile.png | 390 × 844 |
| [workout-summary.webp](../screenshots/showcase/workout-summary.webp) | workout-complete-desktop.png | 1440 × 900 |
| [progress.webp](../screenshots/showcase/progress.webp) | progress-desktop.png | 1440 × 900 |
| [quests.webp](../screenshots/showcase/quests.webp) | quests-desktop.png | 1440 × 900 |

## Existing repository imagery

| Paths | Provenance and release action |
| --- | --- |
| `src/components/Brand.jsx`, `public/favicon.svg`, `src/assets/dashboard-ridge.svg` | Original GymQuest brand mark, matching favicon and hand-authored Dashboard ridge. The showcase captures these assets in the running app. |
| `docs/design-references/01-desktop-dashboard.png`, `docs/design-references/02-mobile-experience.png` | Generated design proposals with name labels, likenesses or training imagery. Publication rights have not been established here. Keep them out of the portfolio pending provenance and publication approval. |
| `screenshots/01.Home.png`, `screenshots/02.Dashboard.png`, `screenshots/03.Create.png`, `screenshots/04.Log.png`, `screenshots/05.Records.png`, `screenshots/06.Achievements.png`, `screenshots/07.History.png` | Historical MVP captures. The data source and underlying media rights are unconfirmed. Keep them out of the portfolio and review before reuse. |
| `docs/screenshots/baseline/`, `docs/screenshots/milestone-03/` through `docs/screenshots/milestone-15/` where present | Historical verification evidence retained with its milestone descriptions. Review each additional capture before public reuse. |
| `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`, `public/icons.svg` | Unused legacy and starter assets removed from the current tree in Milestone 17. Vite no longer copies the sprite. Upstream provenance and applicable notices were not verified. These files remain in reachable Git history and should stay out of deployment and public showcase artefacts. |

The bundled exercise catalog uses original text instructions without GIF or video assets. Legacy ExerciseDB media references can exist in imported records. The recovery exporter sanitises recognised credential fields and URLs. Keep recovery exports private. [Exercise library](../design/exercise-library.md) · [Security architecture](../architecture/security.md)

No repository-level software licence file was found. Public visibility alone does not establish reuse permission. Confirm licensing and redistribution decisions with Victor before public release. Historical files and Git history remain in place.
