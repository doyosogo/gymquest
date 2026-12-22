# Routine management

Plans shows saved routines in stored order. Cards list exercises and identify which entries have planned sets. The primary action opens the workout start screen for that routine. The grid stacks at phone widths and uses two columns from the tablet breakpoint. The shared editor uses a search column beside the exercise list when there is room.

| Action | Route |
| --- | --- |
| Browse routines | `/plans` |
| Create a routine | `/create-workout` |
| Edit a routine | `/plans/:routineId/edit` |
| Log a selected routine | `/workout-log?routine=<encoded-id>` |

A new or edited routine needs a non-blank name and at least one exercise. Old empty templates remain readable and can be filled in, copied or deleted. Names can repeat. Duplicate creates a new routine named with a `(copy)` suffix and independent entry IDs. Delete identifies the routine by ID, asks for confirmation and preserves completed history and records.

The editor shares name and alias search and combined muscle and equipment filters with the Exercise Library. Search results remain visible after an addition, with an added count for repeat selections. The standalone library is linked from Plans, so the editor can keep discovery in context. More Info opens local exercise instructions. Existing provider-origin exercises retain saved metadata. Each addition is an independent exercise instance, including repeat selections. Named move controls keep the entry and its targets together. The first and last items disable the unavailable directions. The exercise search action moves focus directly to the search field.

Sets, reps and external load in kg are optional per entry. Sets and reps accept positive whole numbers. Load accepts zero and decimals. Blank targets remain unspecified. Target values remain separate from completed observations and the session copies them as editable starting targets. Routine planning awards no XP or records. The [persistence contract](../architecture/persistence.md) explains storage compatibility.

Dirty editors intercept in-app navigation and browser back or forward through a native confirmation dialog. Choosing Keep editing restores the editor. The browser can provide a standard warning on refresh or close after user interaction. Prompt availability depends on browser policy, and drafts are kept in memory. Save failures leave the draft in place. If another tab changes or deletes the edited routine, the original baseline prevents overwrite. The editor retains local values so the user can copy them before reopening the current routine.

The native dialogs support Escape, keyboard focus and named actions. The Plans active state includes the editor routes. Form inputs have visible labels, and controls use the approved touch sizing. Long labels wrap. Browser checks are limited to Chrome emulation and do not establish full accessibility conformance or physical-device behaviour.

## Verification

Run `npm run test:run`, `npm run lint` and the retained `node tests/browser/persistence-smoke.mjs` with a preview on port 4177, dev server on 4178 and isolated Chrome DevTools profile on 9227. The fixture is synthetic and uses the existing domain test fixture. Captures are under [Milestone 08 screenshots](../screenshots/milestone-08/).

| Screenshot | Viewport |
| --- | --- |
| `plans-desktop.png` | 1440 × 900 |
| `plans-mobile.png` | 390 × 844 |
| `plans-empty-desktop.png` | 1440 × 900 |
| `plans-empty-mobile.png` | 390 × 844 |
| `routine-editor-desktop.png` | 1440 × 900 |
| `routine-editor-mobile.png` | 390 × 844 |
| `exercise-picker-mobile.png` | 390 × 844 |
| `routine-delete-confirmation.png` | 1440 × 900 |
| `routine-editor-small-mobile.png` | 320 × 568 |
