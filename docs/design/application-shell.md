# Application shell

## Route mapping

| Primary destination | URL | Related URLs |
| --- | --- | --- |
| Dashboard on desktop, Home on mobile | `/` | `/dashboard` opens the same dashboard directly. |
| Workouts | `/workout-log` | `/history` stays in the Workouts section. |
| Plans | `/plans` | `/create-workout` creates a routine. `/plans/:routineId/edit` edits a saved routine. `/exercises` opens the contextual Exercise Library. |
| Progress | `/records` | |
| Quests | `/achievements` | Weekly rewards remain on the Dashboard. |

The dashboard serves as the application home. The original landing page remains available at `/welcome` through the About GymQuest link in the data-management dialog. The dashboard bookmark and all previously named feature URLs remain valid.

## Layout and navigation

`AppShell.jsx` owns the header, main landmark, data dialog and route scroll behaviour. `Navbar.jsx` supplies a single set of five primary links in both layouts. Its Workouts sub-navigation supplies the logger and history links. Primary Workouts uses `aria-current="location"` on History, and the secondary History link uses `aria-current="page"`. Each destination has a visible label and a decorative Lucide icon.

At the existing wide breakpoint of 80 rem, the 240 px sidebar stays in view during document scrolling. On desktop viewports at most 36 rem tall the sidebar scrolls with the page so its lower controls remain reachable. Its compact XP display uses the same saved XP and 100-XP level formula as Dashboard. Tablet widths use the bottom-bar layout to keep the full content width for forms and charts. At 48 rem the gutters increase to 32 px and the mobile destinations are centred. On phones the gutters are 16 px. The five bottom destinations use equal columns and a nominal 64 px bar, with safe-area padding. The app reserves the bar height plus space below the final action. The compact header carries the brand and the Local data control. Below 768 px, the active workout route hides general and secondary navigation while showing a contextual header, Leave workout link and dedicated set action. Leaving the route restores the normal shell.

`PageContainer.jsx` provides wide (96 rem), standard (72 rem), form (52 rem) and reading (44 rem) widths. Forms stay aligned with the desktop content gutter and fit smaller screens. The reading container centres blocking startup views. Pages keep their own content structure and can use surface primitives selectively.

New location entries move focus to the main landmark and scroll to the top. Back and forward restore the recorded offset for that entry during the mounted application session. The skip link precedes the navigation in keyboard order. Route fades are disabled under reduced motion. Native dialogs keep their existing Escape and focus restoration behaviour. Scroll positions are session memory. The workout workspace separately persists logged sets, saved targets and the current exercise. Unsubmitted workout input stays in the mounted page.

## Local data and recovery

Local data opens a native dialog from the sidebar or compact header. `BackupExport.jsx` hosts the same export action for the dialog and the blocking screens, keeping the storage call and redaction policy intact. Migration and recovery have their own export action and a brand-only shell. Neither needs a ready application state. The normal dialog also links to the original landing page.

## Verification and limits

The retained Chrome harness checks the existing persistence journeys, primary and secondary routes, back/forward, skip link, responsive breakpoint changes, normal backup export and mobile action clearance. It uses loopback ports 4177/4178 and a fresh Chrome DevTools profile at port 9227, as described in [persistence verification](../architecture/persistence.md). Run `node tests/browser/persistence-smoke.mjs` after starting the preview, dev server and headless Chrome.

Chrome measured the same document scroll width and content width on Dashboard and Plans at all seven requested viewports. At 320 × 568 the bottom bar measured 64 px, targets measured about 62 × 55 px, and the final workout action cleared the bar by about 53 px at maximum scroll. The harness also checked a short 1440 × 520 desktop and long synthetic routine and exercise names at 320 px. A local chart-frame width cap handles the previous Recharts pixel width during resize. Dashboard charts and remaining route content use their legacy compositions. Physical-device keyboard behaviour, actual safe-area geometry and screen-reader interoperability warrant device and assistive-technology testing.

| Capture | Viewport |
| --- | --- |
| [Desktop dashboard shell](../screenshots/milestone-06/dashboard-shell-desktop.png) | 1440 × 900 |
| [Mobile dashboard shell](../screenshots/milestone-06/dashboard-shell-mobile.png) | 390 × 844 |
| [Desktop plans](../screenshots/milestone-06/plans-shell-desktop.png) | 1440 × 900 |
| [Mobile plans](../screenshots/milestone-06/plans-shell-mobile.png) | 390 × 844 |
| [Mobile workouts](../screenshots/milestone-06/workouts-shell-mobile.png) | 390 × 844 |
| [Tablet navigation](../screenshots/milestone-06/tablet-navigation.png) | 768 × 1024 |
| [Mobile Local data](../screenshots/milestone-06/data-management-mobile.png) | 320 × 568 |
| [Small mobile navigation](../screenshots/milestone-06/small-mobile-navigation.png) | 320 × 568 |
