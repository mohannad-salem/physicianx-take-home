# Project guide for Claude

Read this first in every session. It is the single source of truth for how work happens here.

## The project

- Product brief: docs/brief.md
- Architecture: docs/architecture.md
- Data model: docs/data-model.md
- Look and feel: docs/design.md (every screen follows it; mockups in docs/mockups/)
- The 101 guide: docs/guide.html (publish with /publish-guide)
- Decisions log: docs/decisions.md (read it before making any design choice; if your question is answered there, follow it). Its "Rules in force" list is what applies; open docs/decisions-archive/ only when you need an old decision's reasoning.
- How the workflow runs: workflow/README.md

## Stack

Runs locally only; no deploy. Full reasons in docs/decisions.md (D-002, D-015, D-016).

- Next.js (current stable, App Router), TypeScript in strict mode, npm.
- Tailwind CSS, with the colours and fonts from docs/design.md set as CSS variables. No UI component kit; components are built by hand.
- Gemini through `@google/genai`, called only from Next.js server API routes. The key is `GEMINI_API_KEY` and the model name is `GEMINI_MODEL`, both in a git-ignored `.env.local`; `.env.example` lists both, with no real key and the fastest reliable free-tier Flash model as the default: `gemini-3.6-flash` for now (D-040).
- Zod checks every AI answer before the app uses it.
- Vitest for tests. AI calls are always faked in tests; no test needs a key or the network.
- The profile is saved only in the browser's localStorage. The CV file is never saved anywhere.

## Commands

- Install: `npm install` (then copy `.env.example` to `.env.local` and add a Gemini key)
- Run locally: `npm run dev` (opens on http://localhost:3000)
- Test: `npm test` (runs `vitest run`)
- Type check: `npm run typecheck` (runs `tsc --noEmit`)
- Lint: `npm run lint`
- On Windows PowerShell, use `npm.cmd` instead of `npm` (for example `npm.cmd run dev`).

## Conventions

Folder layout (D-017). Each kind of code lives in one place:

| Folder | What goes there | Rule |
| --- | --- | --- |
| `app/` | Pages, plus two API routes: `app/api/extract/` and `app/api/experience-fit/` | Routes stay thin: they call `lib/ai` and return its result |
| `components/` | Hand-built UI pieces | No business logic; they call `lib/` functions |
| `lib/profile/` | Profile types, the list of fields a match rule reads (D-010, D-013), localStorage save and load | That field list is defined only here |
| `lib/experience-fit/` | Browser side: the `useExperienceFit(profile)` hook (D-018). It fingerprints the experience (role titles, organisations and bullets, D-037), waits a second after typing stops, calls the experience-fit route, shows "Updating…", saves the result to localStorage keyed by fingerprint, and remembers dismissed adjustments | Holds what the AI thinks; never edits the profile itself |
| `lib/matching/` | Gate checks, fit points, reason lines, reading the job corrections, and adding up the final % | Plain functions only: no React, no network, no AI |
| `lib/ai/` | Prompts, Gemini calls, Zod shapes, quote checks (D-006) | Server only. Every AI answer passes Zod and the quote check before leaving this folder |
| `lib/analytics/` | The single `track()` function (D-014) | The only place events are sent from |
| `lib/theme/` | Dark or light theme: dark by default, light when the system asks or the physician switches, the saved choice, and the small script that sets it before the page first paints (docs/design.md, Accessibility) | No colours here; colours live only as CSS variables from docs/design.md |
| `data/job-corrections.json` | The job corrections (D-007), each with its quoted sentence | `starter-pack/jobs.json` is read directly and never edited |
| `data/term-synonyms.json` | Hand-checked synonyms, each tagged with a kind: skills and procedures for fit points (D-021), board names for the board gate (D-033), and the other quiet rewrites (D-024) | The only place synonyms live; read by `lib/matching/` |
| `tests/fixtures/` | Faked AI answers for the 3 CVs, and .txt copies of the CVs | Tests use only these, never a live AI call |
| `tests/fixtures/expected/` | Mohannad's hand-written expected results, one JSON per CV (D-032) | Written by Mohannad; workers read them, never change them to make a test pass. If code and file disagree, raise `needs-decision` |

- `lib/matching/` adds up the final %: the rule points, plus the AI experience-fit level and the pending AI adjustments, which it receives as data. It skips the AI part for blocked jobs, applies the 40% cap, and scales the rules part to 100 when the AI part is unavailable. It never calls the AI itself; the AI result comes from `lib/ai/` through the API route.
- Names: files in kebab-case (`job-card.tsx`), React components in PascalCase (`JobCard`).
- Don't add a UI component kit (D-016).

- Secrets (keys, tokens, passwords) never go in the repo, a pull request or a chat. Keep them in environment variables or a git-ignored file.
- Every change ships with tests for its acceptance criteria.
- If a command in this file can't run in your environment (for example the database tests need Docker), say so in the pull request instead of skipping it silently.
- Keep pull requests small: one ticket (issue or thread) per pull request.

## Branches

- `main` is Mohannad's. Never push to it, never merge into it, never open a pull request that targets it. Only Mohannad merges a milestone into main.
- Gate 2: ask Mohannad "Did you run the Codex review?" before he opens the pull request into main and again before he merges it.
- Each milestone has a branch named `milestone/<slug>`. Feature branches come off it and pull requests target it.
- Never force push. Never rewrite history on a shared branch.
- Never add or remove the `reviewer-approved` or `changes-requested` labels; only the reviewer sets them. Open pull requests as normal pull requests, not drafts.

## When something is not covered

If a design choice is not answered by the docs or the decisions log, do not guess. Stop, describe the question and 2 or 3 options in the pull request or issue, and add the `needs-decision` label. Mohannad answers, and the design partner records the answer in docs/decisions.md.

## Commits

Write clear commit messages describing what changed and why. Do not add co-author or "generated with" lines.
