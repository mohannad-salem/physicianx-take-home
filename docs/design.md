# Design: how the app looks and feels

Owner: Mohannad. Decided in the first design session (D-019), before any screen is built; every screen follows it.

The chosen mockup is `docs/mockups/main-screen.html`. When this file and the mockup disagree, this file wins; tell Mohannad.

## Direction

The app should feel like a feature of PhysicianX's own product: dark navy with a soft blue glow, fully rounded pill buttons, frosted-glass secondary buttons, very thin large headings, and small monospace capitals in outlined pills as section labels. It echoes the feel of physicianx.com but never uses its logo or wordmark. The header just says "Your profile".

Inside that look, the screen stays quiet when everything is right. Only the fields and reasons that need the physician stand out, using calm flags taken from the "Proof" direction: a thin amber line on the left and a soft amber tint that fades out, never a full outline.

Reference: physicianx.com (home page, jobs section, feature cards). Compared and not chosen: `docs/mockups/direction-a-proof.html` (light, editorial) and `docs/mockups/direction-b-physicianx.html` (this direction with loud flags).

## Colours

Dark is the default theme. A light theme exists for people whose system asks for it. Set these as CSS variables (D-016) and never hard-code a colour in a component.

| Token | Dark | Light | Used for |
| --- | --- | --- | --- |
| `--bg-deep` | #0B1020 | #E9EDF7 | Page behind the main frame |
| `--bg` | #131A2D | #F4F6FB | Main frame |
| `--surface` | #182139 | #FFFFFF | Groups, job cards, summary |
| `--surface-2` | #1E2943 | #F7F8FC | Chips |
| `--ink` | #E8ECF5 | #131A2D | Text |
| `--muted` | #A4AEC4 | #4D5874 | Labels, source quotes, points |
| `--line` | #2A3656 | #D9DFEC | Dividers, group borders |
| `--accent` | #3A5AFF | #3A5AFF | Main buttons, the rules part of the meter |
| `--accent-text` | #8FA3FF | #2B47D9 | Accent used as text ("Added by you", the → arrows) |
| `--card-border` | rgba(80,110,255,.45) | rgba(58,90,255,.35) | Thin blue border on job cards and the summary |
| `--glass` / `--glass-border` | white 10% / white 60% | navy 4% / navy 35% | Frosted secondary buttons and label pills |
| `--check` / `--check-soft` | #F5B54A / amber 12% | #8F5A00 / #FCF0DA | "Please check", partial gates (½) |
| `--ok` / `--ok-soft` | #4ADE9A / green 12% | #147A4A / #E1F4EA | Passed gates (✓), score gains, "0 missing" |
| `--missing` | #FF8A9A | #B42335 | "Missing" fields, blocked gates (✗), score drops |
| `--ai` / `--ai-soft` | #B3A6FF / violet 12% | #5A45C8 / #EEEBFB | Everything the AI contributed |

Text contrast is at least 4.5:1 in both themes (white on the accent is about 5:1). Green is kept for good news only, as PhysicianX uses it for money figures.

## Type

- One family: the system font (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`), as PhysicianX uses. No web fonts to load.
- Monospace (`ui-monospace, "SF Mono", Consolas, monospace`) for label pills, tags, source quotes, points and counts.
- Sizes: 11 (label pills, tags) / 12 (quotes, points) / 13.5 (secondary text) / 15 (body) / 22 (section titles, top bar) / 30 (panel titles) / 34 to 40 (the physician's name, match %).
- Weights: 200 for large headings and the %, 400 for body, 600 for job titles and buttons. Nothing in between.
- Label pills: uppercase, letter-spacing 0.08em.
- Percentages use tabular numbers, so they don't jiggle when they change.

## Spacing and shape

- Spacing scale: 4 / 8 / 12 / 16 / 20 / 28 / 40.
- Radius: pills and buttons fully rounded (999px); main frame 22; groups and job cards 18; inner boxes (AI box, summary) 14 to 16.
- Borders, not shadows: 1px `--line` on groups, 1px `--card-border` on job cards. The only glow is the blue radial at the top of the main frame.
- Max width 1300px. On desktop, the profile column is flexible and the matches column is 430px and sticky. Below 900px it becomes one column (D-011).

## Components

- **Buttons:** main = accent pill, white text (one per area: "Next to check", "That's right", "Add teaching", "View matches"). Secondary = frosted glass pill ("Change", "Dismiss", "Start over"). Destructive ("Start over") is a glass pill that asks for confirmation in place ("This clears your profile from this browser. Start over?" with "Clear and start over" / "Keep my profile"), never a browser pop-up. Minimum height 40px (36px for small pills inside a field, with a 44px tap area).
- **Label pills:** small monospace capitals in an outlined glass pill. Used for group names ("CLINICAL"), panel names ("JOB MATCHES") and reason sections ("CAN YOU TAKE IT", "HOW WELL IT FITS").
- **Profile groups:** a `--surface` box with a label pill, then fields as rows (label left, 180px; value right). Rows are separated by thin lines.
- **Field states (D-010):**
  - *From your CV:* plain. If the wording was rewritten using a pair in data/term-synonyms.json, a small monospace source follows the value: Thoracentesis “thora”. Any other rewrite or inference is *Please check* (D-023).
  - *Please check:* a 3px `--check` line on the left, an amber tint fading out to the right, a tag "Please check · affects N jobs", one plain-words reason, the CV line in monospace, and two answer buttons whose labels fit the question ("That's right" / "Change", "Still pending" / "It's active now"). Once answered, the field goes quiet.
  - *Missing:* the same shape in `--missing`, with the tag "Missing · please add" and the input right there. No guessed value.
  - *Added by you:* a tag in `--accent-text`.
  - *Skills and procedures (D-044):* they count as one. When one list has items and the other is empty, the empty one shows "None found" in `--muted`, quiet, not Missing. Both empty: both Missing.
- **Summary strip:** counts as monospace pills ("3 to check", "0 missing"), one quiet sentence, and the "Next to check" main button.
- **Job card (closed):** a big thin % on the left, title and organisation · city, state, a chevron, and a 3px meter underneath: accent for the rules part, hatched violet for the AI part. Clicking the whole top row opens it (this fires `match_opened`, D-014).
- **Job card (open):** "CAN YOU TAKE IT" gate lines (✓ passed in `--ok`, ½ partial in `--check` with −10, ✗ blocked in `--missing`; no board line when the specialty is blocked, D-043), then "HOW WELL IT FITS" lines with points out of the maximum, then an AI box (violet border and tint) holding the experience-fit line with its quote, and any suggested change with its own Accept and Dismiss buttons.
- **"Not a fit right now":** a compact list, not cards. Each row shows a muted %, the title · city, and every blocker, each after an accent arrow ("→ No visa sponsorship; you need a J-1 waiver"). Dead ends come first (visa, specialty, subspecialty board or fellowship, required years, board), then fixable ones (licence, employment type), so a fixable step never looks like the whole story (D-036). Rows whose blockers are all fixable come first, then the rest; within each, by score before the cap, then job id (D-042). A job blocked by the specialty shows no board line (D-043).
- **Locked matches (D-013):** the matches panel shows the label pill, the title, and one line: "Add N missing details to see your matches", with a button that jumps to the first missing field. No percentages are shown, not even greyed out.
- **Empty main list (D-029):** when no job is in the main list, one muted line above "Not a fit right now": "No jobs you can take yet. The closest are below, each with what would change that."
- **Hidden-instructions warning (D-028, provisional):** a box above the summary with a 1px `--missing` border and a soft tint: "Your CV contains text that looks like instructions to an AI. It was not followed.", the text quoted in monospace, "Delete it from your experience if it isn't yours" as a link when it sits in a bullet, and a "Got it" glass pill that closes it for good (saved with the profile).
- **"Based on N unchecked fields":** one amber line under the matches title, gone when nothing is left to check.
- **Phone bottom bar (D-011):** sticky, blurred `--bg-deep`, a short summary ("1 strong fit · 1 partial") and a "View matches" main pill that opens the matches full screen, with a "Close" glass pill. While matches are locked it says "N missing details" with a "Show me" main pill that jumps to the first missing field (D-031).
- **Loading:** while the CV is read, the screen shows what is happening in steps ("Reading your CV", "Pulling out your training and licences", "Checking what's unclear"), each with a thin accent bar. No spinner on its own. While the AI part is re-checked, the AI line says "Updating…".
- **Errors:** an inline box in `--missing` saying what went wrong and what to do next, with a button for that action. Never raw error text.
- **Icons:** no icon library. Status marks are monospace glyphs (✓ ½ ✗ ◆ ± →); the few drawn icons (upload, chevron, close) are inline SVG, 1.5px stroke, round caps.
- **Haptics:** none (web app).

## Motion

- A job card opening: the chevron turns 90° in 180 ms; the reasons appear at once, with no height animation.
- A score change: the number swaps instantly, and a "+2" or "−2" fades in next to the title for 1.6 s, then fades out (250 ms each way).
- "Next to check": scrolls the field to the middle of the screen and gives it a soft amber ring.
- Nothing else moves. Live updates never animate the list order, so nothing jumps under the pointer; a job that changes group simply appears in its new place.
- When the system asks for reduced motion, scrolling is instant and every transition is off.

## Voice

The app talks to a busy physician as a sharp colleague would: short, specific, calm, never salesy. It says what it read, what it isn't sure about, and what the physician can do next.

- Use: "your CV", "check", "add", "licence", "J-1 waiver", the physician's own terms.
- Every reason speaks to the physician as "you", in plain words. Never a code name (in_training, eligible_exam_pending) and never "candidate".
- Avoid: "unlock", "seamless", "elevate", "AI-powered", "magic", needless exclamation marks, and blaming words ("invalid", "failed to parse").
- Example lines:
  - "Everything else came straight from your CV."
  - "Your CV says both “ABIM-BE” and “awaiting”. We read it as exam taken, result not out yet."
  - "Add 2 missing details to see your matches."
  - "No visa sponsorship; you need a J-1 waiver."
  - "We couldn't read this file. Try a PDF or a .txt file under 5 MB."
- Button labels say what happens: "Next to check", "That's right", "Add teaching", "Dismiss", "View matches", "Start over".
- Errors say what went wrong and what to do next. Empty states say what goes here and how to add it.

## Accessibility

- Tap targets at least 44px (small pills get padding around them to reach it).
- Text sizes in rem, so they scale with the browser setting.
- Every control has a label; the % has an accessible name such as "94 percent match".
- Never colour alone: every state also has words or a glyph ("Please check" tag, ✓ ½ ✗, "AI" tag).
- The theme follows the system setting, with a button to switch.
- Focus is always visible (a 2px ring in `--accent-text`).

## Mockups

- Chosen: `docs/mockups/main-screen.html` (main screen, desktop and phone; resize below 900px).
- Upload screen, every state including each error: `docs/mockups/upload-states.html` (D-026, D-027).
- Compared, not chosen: `docs/mockups/direction-a-proof.html`, `docs/mockups/direction-b-physicianx.html`.
