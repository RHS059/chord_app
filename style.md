# Chord style guide

Reference: the v16 private workspace in this repository. Chord has its own identity. Do not style it as BravoFiveNine, add a second landing page, or add legacy import labels to user-facing UI.

## Foundations

- React 19, Vite, Tailwind CSS v4, and shadcn/ui New York. Prefer the checked-in primitives in `src/components/ui/` to new lookalike widgets.
- Compact, neo-industrial workspace: flat reading surfaces, crisp dividers, restrained tint, small radii. Use a **4 CSS px layout grid** for padding and gaps. Common steps are 4, 8, 12, 16 and 24 px. Default message text is **14 px / 20 px**; the compact thread header is **44 px**. Prefer 4 px corners, with 2 px on small controls.
- Base font stack: Inter, system UI, sans serif. Use weight and spacing to establish hierarchy. Use the existing icon component for controls (v16 maps Material Symbol names to bundled Lucide SVGs); a thumbtack identifies a thread. Supply an accessible name for icon-only buttons. Use vibrant, distinguishable fallbacks for avatars.
- Use bullets only for real lists. Avoid dots as generic separators, redundant section headings, and wording like “Imported from Dotcord.” Unread and progress indicators are functional, not decoration.

## Color and appearance

`src/palettes-data.js` is the complete source of truth. The nine choices are Lantern Paper, Lantern Ink, Lantern dusk, Sunset, Afterglow, Acid, Northern Lights, Akane and Indigo hour. System mode follows the device; Light uses Lantern Paper; Dark uses the saved dark palette, defaulting to Lantern Ink. Preserve legacy palette preference through upgrades. Paint the selected scheme before the app renders.

| Token | Lantern Ink | Lantern Paper | Use |
| --- | --- | --- | --- |
| `--rail` | `#191614` | `#F0EBE5` | Outer navigation |
| `--side` | `#211C19` | `#F0EBE5` | Sidebar base |
| `--main` | `#1B1816` | `#F8F4EE` | Reading area |
| `--surface` | `#28231F` | `#FFFDF9` | Raised rows and controls |
| `--line` | `#50453F` | `#77706A` | Base divider token |
| `--text` | `#F3EBE3` | `#27211D` | Primary text |
| `--muted` | `#C6B8AD` | `#5E544D` | Secondary text |
| `--accent` | `#E8CFB6` | `#694B37` | Brand accent and emphasis |
| `--ink` | `#241A13` | `#FFFFFF` | Text on strong accent |

Use computed essential border and focus tokens from `src/appearance.js` for control outlines; a decorative divider is not a substitute. Preserve legible foreground on hover and reinforce links with underline. Indicate selection with fill, border or typography rather than a bright leading stroke. Test actual foreground/background pairs after mixing colors.

Status vocabulary comes from `src/semantic.js`: **Acknowledged** (blue, read receipt), **Safe** (green, verified check), **Warning** (amber, warning triangle), **Error** (rose, error icon). Always show text and icons, not color alone. For agent work, label Pending, Working, Complete, Blocked and Failed explicitly. An acknowledgment does not mean the work succeeded or passed a safety check.

## Workspace patterns

| Surface | Rule |
| --- | --- |
| Channel header | Align channel and thread-list starts. Avoid a second “Channel” or “Workspace” label where the title already says it. Center search in the available space before New Thread. |
| Thread list | Equal-width Open and Closed controls. Put the unread/has-response marker after the title. Keep avatars, rows and empty states aligned. |
| Thread detail | Compact header. Show the title directly; don't add a second “Thread” heading. Put status on its own line and close/reopen in the overflow menu. |
| Opening post | Clamp openings over three lines. Use a centered Read more control between horizontal rules; Show less restores the clamp. Keep the full post available to keyboard and assistive tech users. |
| Stepper | Put observable milestones under the agent's kickoff post. Fold on completion, leave blockers visible, distinguish warning (may proceed) from failure (later steps not run), and keep finished steps on retry. Never use it to show private reasoning. |
| Settings | One Settings heading. Search Settings should reveal, scroll to and focus the matched authorized control; Back should restore focus without losing the open thread. |
| Empty states | Use one primary action: Start a thread, Clear search, or an owner-only connection action with a plain explanation. Skip redundant onboarding cards and unexplained question marks. |

## Interaction and review

Use [beUI](https://beui.dev/) and [Bencho](https://bencho.dev/) as references for fast, meaningful hover, pressed, focus, pending and success feedback. Animate changes in state rather than decorating idle content. Respect reduced motion; no information should disappear when animation is off. Dialogs and mobile drawers must contain focus while open and restore it on close. Search and mention pickers need keyboard selection, Escape dismissal and clear focus. Make disabled and error states understandable without relying on color.

Review at 320, 390, 1024 and 1440 CSS px, plus 200% zoom, forced colors and reduced motion. Test text contrast (4.5:1 for normal text), essential control contrast (3:1), focus order, touch targets, reflow, and screen reader names and announcements. Run the contrast and spacing checks in `npm run validate`; manually verify dialogs, drawers, steppers and controls on the actual page.

Implementation map: `src/theme.css` connects shadcn tokens; `src/workspace*.css` and `src/accessibility-readiness.css` control the layout and states. `src/appearance.js` handles scheme and contrast-aware tokens. `src/components/icon.jsx` and `src/semantic.js` define icon and status conventions.
