# Workout workspace

Workouts opens the saved session when one exists. Otherwise, choose a saved routine and select **Start workout**. Dashboard and Plans show **Resume workout** for the persisted session. A different selected plan cannot replace it.

The workspace shows the routine name, current exercise, targets and explicitly logged sets. Use the two labelled numeric inputs to log reps and external load. Logged rows can be edited or removed. **Log another set** also supports work beyond the set target. **Edit targets** updates the active session only. The overview reports actual set count and recorded volume, and allows direct exercise selection. Previous and Next move through the recorded order.

Desktop and tablet place the exercise workspace beside an overview. Phones stack the overview and footer in the page's normal flow. The existing shell remains visible. The set form precedes secondary Details and Edit targets actions. The normal page bottom gutter clears the bottom navigation.

Buttons and fields have explicit names. Exercise selection exposes its active state. Dialogs use the shared native dialog, including Escape and focus restoration where the opener stays mounted. Reduced motion uses the existing shell setting. Successful completion shows a concise verified result and History link. A partial completion or discard requires confirmation. The workspace has no rest timer or elapsed training estimate.

## Visual verification

All files below are under `docs/screenshots/milestone-10/`. The fixture uses Upper Body A with prescribed bench press, seated cable row and dumbbell shoulder press. Actual sets use explicitly entered differing values.

| Capture | Viewport |
| --- | --- |
| `active-workout-desktop.png` | 1440 × 900 |
| `active-workout-mobile.png` | 390 × 844 |
| `active-workout-small-mobile.png` | 320 × 568 |
| `active-workout-tablet.png` | 768 × 1024 |
| `workout-set-logged.png` | 1440 × 900 |
| `workout-resumed.png` | 1440 × 900 |
| `dashboard-resume-workout.png` | 1440 × 900 |
| `workout-partial-completion.png` | 1366 × 940 |
| `workout-discard-confirmation.png` | 1440 × 900 |
| `workout-completion-result.png` | 1366 × 940 |

Verification uses isolated headless Chrome at seven viewports. Other engines, physical devices and screen readers remain unverified. See the [active workout architecture](../architecture/active-workout.md) for storage, validation, progression and failure handling.
