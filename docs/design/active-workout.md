# Workout workspace

Workouts opens the saved session when one exists. Otherwise, choose a saved routine and select **Start workout**. Dashboard and Plans show **Resume workout** for the persisted session. A different selected plan cannot replace it.

The workspace shows the routine name, current exercise, targets and explicitly logged sets. Use the two labelled numeric inputs to log reps and external load. Logged rows can be edited or removed. **Log another set** also supports work beyond the set target. **Edit targets** updates the active session only. The overview reports actual set count and recorded volume, and allows direct exercise selection. Previous and Next move through the recorded order.

Desktop and tablet retain the workout workspace beside a session overview. At widths below 768 px, a focused workout header replaces the app header and normal navigation while an active session is on the workout route. **Leave workout** opens Dashboard without discarding saved work. Leaving the route restores normal navigation.

The focused workspace puts the exercise position, labelled rep and load fields, primary action and rest timer before the recorded-set list and secondary controls. The log action sits in a dedicated fixed bottom area on phones. The page reserves clearance and the area follows the visible viewport when that API reports a keyboard inset. Numeric inputs use numeric and decimal keyboard hints. Logged-set editing focuses the rep input, and holding Enter does not repeat submission.

The [rest timer](../architecture/rest-timer.md) sits below set entry. It displays time with tabular numerals, announces status changes instead of ticks, and offers accessible controls and settings. Finish and discard remain explicit actions below the workspace and use confirmation dialogs. A verified finish opens the [workout summary](workout-history.md) for the saved session. Failed completion leaves the workout and confirmation available for retry.

## Visual verification

The ten genuine captures below are under `docs/screenshots/milestone-11/`. The fixture uses Upper Body A with bench press, seated cable row and dumbbell shoulder press.

| Capture | Viewport |
| --- | --- |
| `focused-workout-mobile.png` | 390 × 844 |
| `focused-workout-small-mobile.png` | 320 × 568 |
| `focused-workout-logged-sets.png` | 390 × 844 |
| `rest-timer-running-mobile.png` | 390 × 844 |
| `rest-timer-paused-mobile.png` | 390 × 844 |
| `rest-timer-complete-mobile.png` | 390 × 844 |
| `rest-timer-settings.png` | 390 × 844 |
| `focused-workout-desktop.png` | 1440 × 900 |
| `focused-workout-tablet.png` | 768 × 1024 |
| `workout-resume-mobile.png` | 390 × 844 |

Verification uses headless Chrome. Physical keyboards and safe areas, virtual keyboard behaviour on devices, other engines and screen-reader interoperability remain unverified. See the [active workout architecture](../architecture/active-workout.md) for the unchanged draft and completion guarantees.
