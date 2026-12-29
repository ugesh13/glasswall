# File 3 of 15: docs/Design.md

*(UI/UX design brief. Your document #4. Raghvendra owns this file in practice.)*

## 1. Feeling

**"Frosted glass over a dark city."** Calm, official, trustworthy, a little cinematic. The metaphor is the product: glass is transparent. Resolved (proven) things are **clear**; unproven closures look **frosted**; rejected or breached things show a **crack/red edge**. Never decorative-only: every visual state maps to a data state.

Anti-goals: neon cyber-hacker look, purple gradients, emoji as UI, stock-photo hero, a dashboard of 30 equal tiles.

## 2. Colour tokens (dark theme only, contrast checked against `#0B1220`)

| Token | Hex | Use | Contrast on bg |
|---|---|---|---|
| `bg` | `#0B1220` | page background | n/a |
| `surface` | `rgba(255,255,255,0.06)` + `backdrop-blur-md` + 1px `rgba(255,255,255,0.12)` border | glass panels | n/a |
| `text` | `#E6EDF7` | body | about 15:1 |
| `muted` | `#94A3B8` | secondary text | about 7:1 |
| `proven` | `#2DD4BF` (teal) | proven resolved, success | high |
| `unproven` | `#F59E0B` (amber) | closed but unproven, warning, SLA 70 to 100% | about 8:1 |
| `breach` | `#EF4444` (red) | rejected, SLA breach, errors | about 5:1 (use for text only at 18px+ bold, otherwise pair with icon + label) |
| `info` | `#60A5FA` | links, focus accents | high |
| `focus` | `#FFFFFF` 2px outline + 2px offset | keyboard focus | |

Rule: **never convey state by colour alone.** Every chip has an icon and a text label.

## 3. Typography

- UI and body: **Inter** (via `next/font`, open licence).
- Numbers, reference numbers, code: **JetBrains Mono** (open licence).
- Scale: 14 (small), 16 (body), 20, 28, 40 (hero number), 56 (landing headline). Line height 1.5 body, 1.15 headings. Max line length 70 characters.
- Landing headline: "Closed is not resolved." in 56px, tight tracking.

## 4. Components

| Component | Spec |
|---|---|
| **StatusChip** | Pill, icon + text. States: Filed, Assigned, In progress, Waiting for citizen (paused), Closure returned, Awaiting your verification, Proven resolved, Reopened, Closed unverified |
| **SlaChip** | "62% used, 2d 4h left". Colours: under 70% teal, 70 to 100% amber, over 100% red "BREACHED +1d 3h", paused grey with pause icon |
| **EscalationBadge** | "L1 Supervisor", "L2 Dept head", "L3 Nodal officer"; tooltip explains rule |
| **Timeline** | Vertical, icon per event type, relative + absolute simulated time, actor role label, expandable details |
| **AuditCard** | Verdict badge, score bar 0 to 100, reason-code chips, rationale paragraph, footer "AI-generated. Judged text only." and "served from cache" label when applicable |
| **ProofGapBar** | Stacked bar per department: proven (teal) / closed-unproven (amber) / rejected (red) / open (grey) with numeric labels |
| **FlagCard** | Icon, flag name, plain-language meaning, the numbers, n, disclaimer |
| **SyntheticBanner** | Sticky slim bar on every public page: "Synthetic demo data. No real people or cases." Not dismissible |
| **ConfirmRejectPanel** | Two large equal-weight buttons, "Yes, it is fixed" / "No, it is not fixed". No dark patterns: equal prominence, no pre-selection, no guilt copy |
| **TimeMachine** | Admin widget; shows simulated now in an amber frame so nobody forgets it is simulated |

## 5. Layouts (wireframe notes)

**Landing `/`:** top bar (logo "Glass Wall", links: Scoreboard, Patterns, Metrics, How it works, Login). Hero left: headline, 2-line thesis, buttons "See the scoreboard" and "Try the demo". Hero right: **the glass wall**, a grid of about 120 translucent tiles (each = a synthetic complaint): clear teal = proven, frosted amber = closed but unproven, cracked red = rejected. Under hero: a live strip "Closed by departments: N | Proven resolved: M | Proof gap: N-M". Then 3 steps: Department submits closure, AI audits it, Citizen decides. Footer: policy links, grievance officer, synthetic data note.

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

**As built on 29 Dec (this replaces the hero and the "3 steps" of section 5):**

- The home page is a scroll film with seven parts: the wall, the closure, the audit, the citizen looks, the rejection, the proof, the gap. `src/components/film/script.ts` holds the whole timeline as plain numbers.
- The text is ordinary HTML above the canvas. Only one part can be read at a time, and the keyboard moves the film too.
- Without motion, WebGL or enough computing power, the same parts stand below each other with still pictures.
- Other pages: frosted glass panels over a blurred city, a light under the pointer, cards that tilt a little on the sign-in page, a skyline of glass towers on the scoreboard, and bars that draw themselves while they scroll into view. Working pages (citizen, officer, admin) stay calm.
- Every movement uses only `transform` and `opacity`, and stops for people who prefer reduced motion.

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

