# PhysicianX CV to match

Upload a physician's CV (PDF or .txt) and the app reads it into a profile you can check and correct, then ranks 12 sample jobs against it. Each job shows how well it fits and, when it doesn't, what would change that. Gemini reads the CV; the matching rules are plain code.

## Run it

```
npm install
cp .env.example .env.local   # then put your Gemini key in .env.local
npm run dev
```

Open http://localhost:3000.

On Windows PowerShell, use `npm.cmd` instead of `npm`, and `Copy-Item .env.example .env.local` instead of `cp`.

## Gemini key

A free key from Google AI Studio is enough: https://aistudio.google.com/apikey. Put it in `.env.local` as `GEMINI_API_KEY`. The app starts without a key, but reading a CV needs one. `GEMINI_MODEL` (default `gemini-3.6-flash`) changes the model.

Google's free tier allows about 20 requests a day per project for this model; each CV uses 2 to 3, so you can try all 3 CVs comfortably.

## Tests

```
npm test
```

Tests fake every AI answer, so they need no key and no network. `npm run lint` and `npm run typecheck` run the other checks.

## What's in this repo

**The app**
- `app/`: the pages and the two API routes that call Gemini.
- `components/`: the screens, built by hand.
- `lib/`: the logic: `profile/`, `ai/`, `matching/`, `experience-fit/`, `analytics/`, `theme/`.
- `data/`: hand-checked job corrections and synonyms. `starter-pack/`: the CVs and jobs as provided, unchanged.
- `tests/`: the tests, with faked AI answers and the expected results for the 3 CVs.

**How it was planned**
- `NOTES.md`: my answers to the brief's questions.
- `docs/`: the product brief, decisions log, design, mockups and the feature's acceptance criteria.

**The AI workflow it was built with**
- `CLAUDE.md`, `workflow/`, `.claude/`, `.github/`, `SETUP.md`, `design.ps1`, `design.sh`: the instructions, review rules and checks for the AI agents that wrote the code. Not needed to run the app.
