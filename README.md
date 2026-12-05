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

## Tests

```
npm test
```

Tests fake every AI answer, so they need no key and no network. `npm run lint` and `npm run typecheck` run the other checks.
