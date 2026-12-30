# File 3 of 15: docs/Design.md

*(UI/UX design brief. Your document #4. Raghvendra owns this file in practice.)*

*Sections 1 to 3 and the "as built" part of section 6 were rewritten on 30 Dec, when the team lead chose a light look with navy and teal. The dark first version is in the git history (tag `verified-2026-12-29` and later).*

## 1. Feeling

**"A white wall with a window in it."** Calm, official, trustworthy. The metaphor is the product: what is proven can be seen through, what is only claimed is behind frosted glass, what the citizen rejected is broken. Never decoration alone: every visual state stands for a state of the data.

Behind the glass are real photographs of real places (`docs/PHOTOS.md`). There are no drawn figures, no icons as decoration and no invented scenes.

Anti-goals: neon, purple, glowing or coloured gradients, emoji as UI, figures and mascots, a dashboard of 30 equal tiles, the look of a ministry template.

## 2. Colour tokens (`src/app/globals.css`)

**Navy is structure. Teal is what you can do and what is proven.** Every other colour is a state of a case.

| Token | Hex | Use | Contrast on white |
|---|---|---|---|
| `bg` | `#FFFFFF` | page, cards | |
| `alt` | `#F4F7FA` | second background: page heads, bands, table heads | |
| `navy`, `text` | `#142B49` | headings, text, top strip, footer, chosen option | 14.3 |
| `muted` | `#475569` | second text | 7.6 (7.1 on `alt`) |
| `teal`, `proven` | `#0D9488` | proven resolved, active tab, charts | 3.7, so never for text |
| `action` | `#0F766E` | main button, links | 5.5 (5.1 on `alt`) |
| `action-deep` | `#0B5F59` | the same under the pointer | |
| `line` | `#DCE5ED` | lines between and around cards | decoration only |
| `edge` | `#7C8DA3` | outline of fields and buttons | 3.4 |
| `unproven` | `#BF8014` | closed but not proven, time running out | 3.3 |
| `breach` | `#B03A34` | rejected, time limit missed, errors (text: `#9F312C`, 7.1) | 6.0 |
| `info` | `#2F5D8C` | neutral steps of a case | 6.9 |
| `quiet` | `#7B8BA1` | still open | 3.5 |

- **Two values differ from the brief on purpose.** White on `#0D9488` reaches 3.7:1 and small text needs 4.5:1, so buttons and links use the darker `action`. The outline of a field needs 3:1, and `#DCE5ED` has 1.3:1, so fields use `edge`.
- The three state colours of the charts were checked for colour-blind readers with a validator (all checks passed).
- **Never convey state by colour alone.** Every chip has an icon and a label.
- Gradients only where light falls: the glass, the shadow under it, and the floor of the home page.

## 3. Typography

- **Public Sans** (SIL Open Font License), one family for everything. It was drawn for public services.
- Weights: 400 text, 520 to 600 labels and buttons, 680 headings. No capitals for emphasis, no monospaced type.
- Figures get equal width only where they stand below each other in a table.
- Scale: 14, 16, 20, 28, 40, 60. Line height 1.55 for text, 1.15 for headings. At most 68 characters in a line.
- **Never use a case number as the text of a link in a sentence.** It is 18 capitals and figures long. Say what opens: "Open the full record of this case".

## 4. Components

| Component | Spec |
|---|---|
| **StatusChip** | Pill, icon + text. States: Filed, Assigned, In progress, Waiting for citizen (paused), Closure returned, Awaiting your verification, Proven resolved, Reopened, Closed unverified |
| **SlaChip** | "62% used, 2d 4h left". Colours: under 70% teal, 70 to 100% ochre, over 100% brick red "BREACHED +1d 3h", paused grey with pause icon |
| **EscalationBadge** | "L1 Supervisor", "L2 Dept head", "L3 Nodal officer"; tooltip explains rule |
| **Timeline** | Vertical, icon per event type, relative + absolute simulated time, actor role label, expandable details |
| **AuditCard** | Verdict badge, score bar 0 to 100, reason-code chips, rationale paragraph, footer "AI-generated. Judged text only." and "served from cache" label when applicable |
| **ProofGapBar** | Stacked bar per department: proven (teal) / closed-unproven (ochre) / rejected (brick red) / open (slate) with numeric labels |
| **FlagCard** | Icon, flag name, plain-language meaning, the numbers, n, disclaimer |
| **SyntheticBanner** | Sticky slim bar on every public page: "Synthetic demo data. No real people or cases." Not dismissible |
| **ConfirmRejectPanel** | Two large equal-weight buttons, "Yes, it is fixed" / "No, it is not fixed". No dark patterns: equal prominence, no pre-selection, no guilt copy |
| **TimeMachine** | Admin widget; shows simulated now in an ochre frame so nobody forgets it is simulated |

## 5. Layouts (wireframe notes)

**Landing `/`:** top bar (logo "Glass Wall", links: Scoreboard, Patterns, Metrics, How it works, Login). Hero left: headline, 2-line thesis, buttons "See the scoreboard" and "Try the demo". Hero right: **the glass wall**, a grid of about 120 translucent tiles (each = a synthetic complaint): clear with a teal rim = proven, frosted with an ochre rim = closed but unproven, cracked with a red rim = rejected. Under hero: a live strip "Closed by departments: N | Proven resolved: M | Proof gap: N-M". Then 3 steps: Department submits closure, AI audits it, Citizen decides. Footer: policy links, grievance officer, synthetic data note.

**Scoreboard:** headline numbers row, then table with ProofGapBar column, sortable. Right rail: "How to read this" card.

**Public case page `/case/[ref]`:** one column. The holder bar is the hero: each segment is one holder, width = hours held, teal when inside SLA and red after the breach point, with text labels. This picture is what makes "who held it, for how long" clear in the video.

**Citizen detail:** two columns on desktop (timeline left 60%, status and actions right 40%), stacked on mobile; the verification panel pins to the top on mobile when active.

**Officer detail:** left complaint + ownership history + SLA; right action panel; audit verdict card appears inline under the closure form.

**Admin:** 2x2 grid: Time machine, Sweep, Integrity panel, Reset.

## 6. Motion (Raghvendra's area; keep it earned)

- Page transitions: 200 to 300 ms fade and 8px slide, via `framer-motion` **only if** we already approved the dependency; otherwise CSS.
- The glass wall tiles: tile state changes animate (frost to clear) when data changes.
- The 3D version of the glass wall (react-three-fiber) is **P2**. It must lazy-load, cap at 60 fps on a mid laptop, stay under about 1.5 MB, and show a static SVG fallback when `prefers-reduced-motion` is set or WebGL fails. If it is not done by Wed 30 Dec, 6 PM, ship the 2D version. A broken 3D hero costs more than it earns.
- Respect `prefers-reduced-motion`: no parallax, no auto-animations.

**As built on 30 Dec (this replaces the hero and the "3 steps" of section 5):**

- The home page is a scroll film with seven parts: the wall, the closure, the audit, the citizen looks, the rejection, the proof, the gap. `src/components/film/script.ts` holds the whole timeline as plain numbers.
- The wall is 120 panes in front of a photograph of a city. The camera goes through one frosted pane to a window with a lane behind it. "Case closed" stands on the glass like lettering on an office door. The citizen wipes the glass and sees that the lamp is dark, the glass breaks, and at the end the lamp is lit and the pane is clear.
- Visitors can wipe the frost with the pointer. The panes of the wall name their case.
- The text is ordinary HTML beside the canvas. Only one part can be read at a time, and the keyboard moves the film too.
- Without motion, WebGL or enough computing power, the same parts stand below each other with still pictures.
- Other pages: standing panes of glass per department on the scoreboard, two photographs with a frosted title on the login page, and bars that draw themselves while they scroll into view. Working pages (citizen, officer, admin) stay calm.
- Every movement on ordinary pages uses only `transform` and `opacity`, and stops for people who prefer reduced motion.

## 7. Accessibility checklist (build in, do not bolt on)

- Contrast AA everywhere; verify with axe.
- All interactive elements keyboard reachable, visible focus ring, logical tab order, no keyboard traps in modals (Esc closes, focus returns).
- Landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, labelled form fields, error messages linked with `aria-describedby`.
- Tables have `th scope`. Charts have a text alternative (a data table toggle).
- Every image has meaningful `alt` or `alt=""` if decorative. The 3D canvas has `aria-hidden` and a text summary next to it.
- Touch targets at least 44 by 44 px.

## 8. Copy rules (UX writing)

- Plain English, 8th-grade level. Say "Not fixed", not "Contest resolution."
- Never blame the citizen. Never use urgency tricks (no fake countdowns). The only countdown is the real verification window.
- Auditor copy always says "AI-generated, judged from text only."
- Flag copy always says "a reason to look, not a finding of wrongdoing."

## 9. Frontend handoff contract (so Raghvendra and the agent do not collide)

- All data shapes live in `src/lib/validation/schemas.ts` (zod) and are exported as TypeScript types. **Raghvendra never edits API route files or migrations.** The agent never edits `src/components/ui/*` styling decisions without asking.
- Until the API is ready, Raghvendra builds against `src/mocks/*.json` fixtures that match the zod schemas exactly.
- Branches: `ui/<screen>`; the agent works on `feat/<milestone>`; merge to `main` via PR after typecheck passes.

