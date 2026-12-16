# GymQuest design system

## Approved reference analysis

The [desktop concept](../design-references/01-desktop-dashboard.png) uses a near-black field, slightly raised charcoal panels and thin neutral outlines. Electric lime identifies the selected destination, primary workout action and progress. A bold, tightly spaced sans-serif gives the main heading and training numbers priority. Supporting copy uses white and muted grey with more relaxed spacing. The silhouette and photography act as background texture. Navigation uses consistent line icons and the wordmark is paired with two forward-leaning slashes.

The [mobile concept](../design-references/02-mobile-experience.png) carries over the same hierarchy. Dividers and spacing replace many desktop panels. The active workout uses readable numeric columns, a prominent full-width action, large tap targets and visible set states. Line icons are compact inside larger hit areas. Controls and cards have modest radii. The rounded phone frames are presentation devices.

This milestone carries over matte surfaces, the accent hierarchy, athletic typography, restrained borders, clear control proportions and the slash motif. Secondary text and control edges have been strengthened for contrast. The application shell uses a desktop sidebar and a bottom bar on narrower screens. List rows reflow to retain their control sizes. Concept progress, durations and personalised copy are illustrative. The existing dashboard layout, matte canvas aside, and the rest of the workout screens retain their legacy styles. Workout-session design, photography and mountain art remain separate work.

## Tokens and typography

Tailwind 4 imports `src/index.css`, which defines the shared semantic tokens. `src/App.css` consumes them in the component layer. Component markup can combine these roles with existing Tailwind layout utilities.

| Role | Treatment |
| --- | --- |
| Canvas and surfaces | Canvas `#101110`, primary `#191B1A`, secondary `#202320`, elevated `#242724`, hover `#2C302B`. |
| Text | Foreground `#F4F4F4`, secondary `#C8CCC6`, muted `#A2A8A0`. |
| Controls | Lime `#C9F52F` with dark label. Hover, active and disabled are separate tokens. A high-contrast 2 px offset outline marks keyboard focus. |
| Borders | Thin charcoal separators. A stronger boundary marks inputs and dialog edges. |
| Feedback | Success, warning, error and information include a line icon plus visible text. Errors use alerts. Other messages use status semantics. |
| Spacing and motion | 4 px base increments, 44 px regular controls, 48 px primary actions, 8 px control radius and 12 px panel radius. Breakpoint aliases at 48 and 80 rem. The restrained dialog shadow separates it from the overlay. Fast state changes use 140 ms with a reduced-motion override. |

The system stack uses the platform sans-serif, including Segoe UI where present. No font files or external font services are required. Page titles scale from 30 to 40 px, section headings use 22 px and card titles use 17 px. Body and input text use 16 px, labels and button text 14 px and metadata 13 px. Heading weight is stronger than label or body weight. Numeric fields and metric roles use tabular figures. Set a component's semantic role according to its function. Heading tags still follow the document hierarchy.

## Brand and primitives

`Brand.jsx` renders an original two-slash SVG with the GymQuest wordmark. The compact variant keeps an accessible name through visually hidden text. The matching favicon has a matte tile for visibility against light and dark browser chrome. Lucide React supplies decorative line icons, with a consistent 18 px size and 1.75 stroke. Icon-only controls have explicit names.

| Primitive | Usage |
| --- | --- |
| Button | Primary, secondary, ghost and destructive styles. An icon-only mode keeps a 44 px hit area. Buttons default to the native non-submit type. Busy labels and disabled semantics prevent accidental repeat actions. |
| Field | Native text, search or number input with an associated label and optional helper/error IDs. Existing aggregate logging inputs keep their numeric semantics. |
| Surface | Optional header and footer, reusable padding and subtle border. Use flat lists where a panel adds no separation. |
| Feedback | Accessible error, success, warning, information, empty and loading messages. |
| Progress | Native determinate progress with an accessible label. Out-of-range values clamp. Unavailable values produce explanatory text in place of a fabricated percentage. Used for existing dashboard XP and weekly progress. |
| Dialog | Native modal dialog with an accessible heading, named close control, Escape handling, background inertness, focus restoration and viewport-bound scrolling. Exercise details keep saved text and never load remote media. |

Production integration covers the shared header and typography, routine creation and search, exercise details, migration/recovery feedback, and the existing two dashboard progress bars. Routine storage, workout logging, charts, achievements and progression calculations are unchanged.

## Review and verification

Run `npm run dev` and open `/tests/fixtures/design/` on that local server. The fixture uses synthetic examples and no application store. Vite's production build has only the application entry. The fixture is not registered in React Router and is not copied into the production output.

The Chrome regression harness checks the showcase and integrated routine search at 1440 × 900, 1280 × 800, 768 × 1024, 390 × 844 and 320 × 568. It checks representative token contrast, keyboard dialog open/close, initial and restored focus, blocked background focus, label connections, control dimensions, disabled/loading state and reduced-motion CSS. These are scoped checks against relevant accessibility criteria. Manual screen-reader and non-Chrome verification are still pending. The shell uses one set of links with shared active and focus conventions. Legacy page-specific styling and motion remain visible outside the integrated surfaces.

See the [Milestone 05 screenshots](../screenshots/milestone-05/) for captures of the running fixture and integrated application.

## Application shell

Use the shared page containers for wide, standard, form and reading layouts. Keep navigation labels visible at every breakpoint, apply lime to the current destination, and use the shared focus outline for keyboard interaction. See [application shell](application-shell.md) for route mapping and layout behaviour.
