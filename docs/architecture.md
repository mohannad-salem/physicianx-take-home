# Architecture

Keep this to 1 or 2 pages. Test: if two workers read this and built separate features, would their work fit together?

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| App | Next.js (current stable, App Router), TypeScript strict, npm | The company's stack; 3-command README (D-016) |
| Styling | Tailwind CSS with the tokens from docs/design.md as CSS variables; no UI kit | Fast, and the look stays the chosen one (D-016, D-019) |
| AI | Gemini via `@google/genai`, free AI Studio key; model name in `GEMINI_MODEL`, default `gemini-3.6-flash` | Free for reviewers; reads PDFs directly; model change is one line (D-002, D-016, D-040) |
| AI answer checking | Zod shapes, plus code checks for quotes and field names | AI answers can't break the app or inject points (D-003, D-006) |
| Storage | Browser localStorage only; the CV file is never stored | Survives a refresh, stays on the machine (D-015) |
| Analytics | One `track()` function printing to the console | Swap to PostHog by changing one file (D-014) |
| Tests | Vitest; AI calls always faked | Run anywhere, no key or network (D-016) |

## Main pieces and how they connect

```
Browser                                                  Server (Next.js API routes)
-------                                                  ---------------------------
Upload  ──── PDF file or text ───────────────────────►  /api/extract ──► lib/ai: extraction prompt ──► Gemini
   ◄──── profile (fields + state + reason + source) ───                 (Zod check, quote checks)

lib/profile  (what the physician says; localStorage)
   │
   ├── experience bullets ──► lib/experience-fit: useExperienceFit(profile)
   │                           fingerprint, wait 1 s, call ───────► /api/experience-fit ──► lib/ai ──► Gemini
   │                           ◄── per job: level + quote, adjustments (Zod + quote + field checks)
   │                           saves result by fingerprint; remembers dismissals
   ▼                           ▼
lib/matching  (plain functions): jobs.json + data/job-corrections.json + profile + AI result
   ──► per job: gates, fit points, AI points, adjustments, final %, group, reason lines
   ▼
Main screen: profile (left) and matches (right); phone: profile + bottom bar
```

1. **Extraction.** The upload sends the file to `/api/extract`. PDFs go to Gemini as the file itself; .txt goes as text (D-008). The prompt wraps the CV as data and tells the model to ignore instructions inside it; the model also lists anything that looks like instructions aimed at it, which the review screen warns about (D-006). The answer is checked by Zod and returned as a profile where every field has a state (from CV / please check / missing), a short reason when it's "please check", and the CV line it came from. Code (not the AI) works out years in practice from the dates. The answer also says whether the file looks like a physician's CV; if not, the route returns that as an error and no profile is made (D-027). Each failure comes back as one named kind (wrong type, too big, unreadable, not a physician's CV, no key, free limit, can't reach Gemini, incomplete answer, Gemini is busy) so the upload screen can show its message (D-026, D-038, docs/mockups/upload-states.html). When Gemini answers that it is busy, `lib/ai` retries up to twice before returning that error; the same retries apply to the experience-fit call, which then counts as failed ("Experience fit unavailable") (D-038). Code also marks a board exam result or licence application as "please check" when it is still pending more than 12 months after its date; a year-only date counts from the end of that year (D-039). Before that, a board whose CV line says "awaiting" or "pending" is set by code to exam taken, result pending, whatever the AI read (D-041). Extraction splits a combined item ("X and Y") into separate skills or procedures. Code also sets the state of every rewritten field: quiet "from CV" only if the original wording and the standard term are a pair in `data/term-synonyms.json`, otherwise "please check" (D-023). A role title can add a skill (a hospitalist role adds "inpatient medicine", D-022), always as "please check". Reformatting dates and US state codes is not a rewrite and stays quiet, except a date that reads two ways ("03/04/2021"), which is "please check" (D-025).
2. **Review.** The physician confirms, fixes or fills in fields. Every edit is saved to localStorage and fires `field_corrected` when it changes a value (D-014).
3. **Experience fit.** `useExperienceFit` sends only the reviewed experience (each role's title, organisation and bullets) and the 12 jobs to `/api/experience-fit`, in one call, at temperature 0 (D-004, D-006, D-037). The fingerprint covers the same text. It gets back, per job, a level (none / some / good / strong = 0 / 7 / 14 / 20) with a quote, plus adjustments. Each adjustment quotes the experience, names the rule it disagrees with, and carries one profile change (add a fact, or mark a skill or procedure "limited"). A quote may come from a role title, an organisation or a bullet. `lib/ai` drops any rating or adjustment whose quote isn't found word for word in that experience, or whose field isn't on the fixed list. A level above "none" without a valid quote becomes "none".
4. **Matching.** `lib/matching` runs in the browser on every change and is instant (D-017):
   - **Gates** (D-012, D-020): specialty, licence, visa, board, required years, required subspecialty board or fellowship, employment type. Each is passed, partial (−10 each) or blocked. The exact line is listed in D-012; employment type is passed or blocked only (D-020). Only a board in the job's own specialty counts, using board pairs from `data/term-synonyms.json` (D-033). A required subspecialty board or fellowship is met when the physician's name contains the job's as whole words, one way only; the same match decides the specialty fit points (D-034). ECFMG never changes the visa gate (D-035). When the specialty gate blocks, the board gate is left out of that job's lines and blockers (D-043). Every reason line speaks to the physician as "you", never a code name or "candidate".
   - **Fit points, 80:** specialty 30, skills and procedures 25 ("limited" counts half), years beyond the minimum 10, location 10, languages 5. How each category earns its points is exact and listed in D-021 (skills and procedures are matched on standard terms plus `data/term-synonyms.json`).
   - **AI points:** the experience-fit level (0 to 20), plus pending adjustments (total clamped to ±5).
   - **Blocked jobs:** no AI points, no adjustments, final % capped at 40, and placed in "Not a fit right now" listing every blocker: dead ends first (visa, specialty, subspecialty board or fellowship, required years, board), then fixable ones (licence, employment type). Rows: jobs whose blockers are all fixable first, then the rest; within each, by score before the cap, then job id (D-005, D-036, D-042).
   - **AI unavailable** (no key, error): the rules part is scaled to 100 and the reason says "Experience fit unavailable" (D-004).
   - Each fit category is rounded to a whole number; the final % is rounded once and clamped to 0 to 100.
5. **Lock.** No % is computed while any field a match rule reads is missing; the matches panel asks for them instead (D-013). Skills and procedures count as one: either list having items is enough (D-044).

## Rules every feature must follow

- Code lives where CLAUDE.md's layout table says (D-017). `lib/matching` never calls the AI, React or the network. `lib/ai` is server only.
- Every AI answer passes Zod and the quote checks before it leaves `lib/ai`. The AI never decides a gate, never computes years, and never adds more than 20 + 5 points.
- The list of fields a match rule reads is defined once, in `lib/profile`. It drives both the "Next to check" order (D-010) and the matches lock (D-013).
- `starter-pack/jobs.json` is never edited; corrections live in `data/job-corrections.json`, each with the description sentence that justifies it (D-007).
- Accepting an AI adjustment changes the profile through `lib/profile` (the same path as a manual edit); dismissals are stored by the change they carry (D-018).
- Analytics only through `track()` (D-014). Never log CV text, names, emails or phone numbers in an event.
- Errors are shown in plain words with a next step (docs/design.md, Voice). An AI failure never blocks the rules part of the score.
- No secret in the repo: `GEMINI_API_KEY` and `GEMINI_MODEL` live in `.env.local`; `.env.example` lists both, without a real key.

## Environments

Local only: `npm run dev` on the developer's or reviewer's machine. Nothing is deployed. CI on GitHub runs install, lint, type check and tests on milestone branches.
