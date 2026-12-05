# Decisions log

Every agent reads this before making a design choice. Only the design partner edits this file, and only to record a decision Mohannad made.

It stays short on purpose, because every thread and every review reads it:
- **Rules in force:** one line per decision that still applies, newest first. This is what to follow.
- **Full entries for the current milestone:** the question, options and reasoning for decisions made since the last milestone was merged.

When a milestone is finished, the design partner's "milestone close" session moves its full entries to `docs/decisions-archive/<slug>.md` and keeps their one-line rules here. D-numbers never change. Open an archive file only when you need an old decision's reasoning or the options that were turned down.

## Rules in force

- D-044: Skills and procedures count as one for Missing: if either list has items, the other is not Missing and shows "None found"; only both empty is Missing. (first milestone)
- D-043: When the specialty gate already blocks a job, the board line is not shown for that job (not in its gates, not in its blockers). (first milestone)
- D-042: "Not a fit right now" lists jobs whose blockers are all fixable (licence, employment type) first, then the rest; within each group by score before the cap, then job id. (Refines D-036.) (first milestone)
- D-041: When the CV line a board comes from says "awaiting" or "pending", code sets the board status to exam taken, result pending (eligible_exam_pending), whatever the AI read. (first milestone)
- D-040: The default model in .env.example is the fastest reliable free-tier Flash model, gemini-3.6-flash for now; the name still lives in GEMINI_MODEL. (Amends D-016.) (first milestone)
- D-039: Code marks a board exam result or a licence application as Please check when it is still pending more than 12 months after its date (a date given only as a year counts from the end of that year), with a reason that says when it was pending and asks if it still is. (first milestone)
- D-038: "Gemini is busy" is a ninth error kind (adds to D-030 and D-026's reading problems), shown as "Gemini is busy right now. Wait a minute, then try again."; both Gemini calls are retried up to twice before giving up (for experience fit, giving up means "Experience fit unavailable"). (first milestone)
- D-037: The experience-fit call reads each role's title and organisation as well as its bullets, and a quote may come from any of them; the word-for-word quote check still applies. (Widens D-006 and D-018.) (first milestone)
- D-036: A blocked job lists every blocker, dead ends first (visa, specialty, subspecialty board or fellowship, required years, board), then fixable ones (licence, employment type); the order of the rows is set by D-042 (which replaced this rule's tie order). (Refines D-005.) (first milestone)
- D-035: ECFMG certification does not affect the visa gate. (first milestone)
- D-034: A subspecialty, subspecialty board or fellowship name matches the job's when the physician's name contains the job's name as whole words, one way only ("Critical Care Medicine" meets "Critical Care"; "Cardiology" does not meet "Interventional Cardiology"); the same match decides the gate (D-012) and the specialty points (D-021). (first milestone)
- D-033: Only a board in the job's own specialty counts for the board gate, with board pairs in data/term-synonyms.json linking names ("Cardiovascular Disease" counts for Cardiology); a board in another specialty counts as none for that job; residents follow D-012. (first milestone)
- D-032: Hand-written expected results live as one JSON file per sample CV in tests/fixtures/expected/, each holding its inputs (today's date, answers to fields that start Missing, assumed AI levels), the expected profile, the top 3 matches and one blocked job with points per category; tests read them directly. (first milestone)
- D-031: On a phone, while matches are locked, the bottom bar says "N missing details" with a "Show me" main button that jumps to the first missing field (instead of "View matches"). (first milestone)
- D-030: cv_extracted on failure carries the error kind (wrong type, too big, unreadable, not a physician's CV, no key, free limit, can't reach Gemini, incomplete answer, and Gemini is busy from D-038). (Adds to D-014.) (first milestone)
- D-029: When no job is in the main list, the matches panel says "No jobs you can take yet. The closest are below, each with what would change that." above "Not a fit right now". (first milestone)
- D-028: suspected instructions found in the CV show in a box above the summary, in the Missing colour: "Your CV contains text that looks like instructions to an AI.", the quoted text, a link to delete it when it sits in an experience bullet, and a "Got it" button that closes the box for good (saved with the profile, so it stays closed after a refresh). (first milestone)
- D-027: Extraction says whether the file looks like a physician's CV; if not (e.g. a nurse's CV or an unrelated PDF), the upload screen shows "This doesn't look like a physician's CV" with "Choose another file", and no profile or matches are made. (first milestone)
- D-026: The upload screen follows docs/mockups/upload-states.html: a drop box that stays on screen through every error; file problems offer "Choose a file", reading problems (no key, free limit, no network, incomplete answer, Gemini is busy from D-038) offer "Try again" with the same file kept in page memory only until reading succeeds or the physician picks another; no Cancel while reading; no "fill in by hand" (on the "with more time" list). (first milestone)
- D-025: Reformatting is not a rewrite: dates and US state codes ("7/2020", "NJ") are put in standard form and stay quiet with no source; a date that can be read two ways (e.g. "03/04/2021": 3 April or 4 March) is "Please check"; a date with only one possible reading ("13/03/2021", no month 13) stays quiet. (first milestone)
- D-024: data/term-synonyms.json holds every trusted rewrite, each pair tagged with a kind (skill, procedure, language, fluency, visa, board); matching only uses pairs of the right kind (skill and procedure pairs for fit points, board pairs for the board gate, D-033); subspecialty guesses (e.g. Hospitalist → Hospital Medicine) are never in it and stay "Please check". (first milestone)
- D-023: A rewritten value shows as "From your CV" (quiet, with its source) only when the CV's wording and the standard term are a pair in data/term-synonyms.json, checked by code; every other rewrite or inference is "Please check", so the AI never decides a guess is simple. (Changes D-010.) (first milestone)
- D-022: A hospitalist role on a CV is read by extraction as the skill "inpatient medicine", always shown as "Please check" with the role line as its source; "hospitalist" is not added to data/term-synonyms.json. (first milestone)
- D-021: Fit points are exact: specialty 30 (job has no subspecialty or it matches the physician's subspecialty or fellowship, matched as in D-034) or 15; skills and procedures 25 × share of the job's deduplicated items held (limited = half; none asked = 25), matched on standard terms plus the skill and procedure pairs in data/term-synonyms.json (file widened by D-024); years beyond the minimum 10 / 8 / 6 / 4 for 3+ / 2+ / 1+ / 0+ extra years, 0 below a preferred minimum; location 10 preferred state, 6 open to relocation, 0 otherwise; languages 5 if none preferred or one spoken fluently, 2 if only basic, 0 if none (English never counts); each category rounded, final % rounded once. (first milestone)
- D-020: Employment type is a gate: a job type the physician said they don't want is blocked, with a reason that says so (e.g. "You said full-time only; this is a locum role"); "open to any" passes; the 80 fit points are unchanged. (first milestone)
- D-019: The app's look echoes PhysicianX (dark navy, blue glow, pill buttons, thin headings, monospace label pills), with no PhysicianX logo or wordmark, and "Please check" fields use calm flags (thin amber left line, fading amber tint); docs/design.md and docs/mockups/main-screen.html are the reference. (first milestone)
- D-018: In the browser, lib/profile/ holds only what the physician says, and a separate useExperienceFit(profile) hook in lib/experience-fit/ holds what the AI thinks (fingerprint, debounce, route call, "Updating…", localStorage by fingerprint, dismissed adjustments); the page passes both to lib/matching/, the one place they meet; dismissals are remembered by the profile change they carry (field + action + value), so a re-run doesn't suggest them again. (first milestone)
- D-017: Code lives by kind (app/, components/, lib/profile, lib/matching, lib/ai, lib/analytics, data/, tests/fixtures; table in CLAUDE.md); lib/matching/ adds up the final % from rule points plus the AI level and adjustments it receives as data, skips the AI part for blocked jobs, applies the 40% cap and the scale-to-100 fallback, and never calls the AI itself. (first milestone)
- D-016: Stack: npm, Next.js (current stable, App Router), strict TypeScript, Tailwind CSS with design tokens as CSS variables, no UI component kit, @google/genai, Zod to check every AI answer, Vitest with AI calls always faked, ESLint and tsc; no browser tests this milestone. The Gemini model name lives in the GEMINI_MODEL environment variable; its default in .env.example is set by D-040. (first milestone)
- D-015: The profile is saved only in the browser's localStorage (a "Start over" button wipes it); the CV file itself is never saved anywhere: it goes to Gemini once and is dropped. Both Gemini calls run in Next.js server API routes with the key in a git-ignored .env.local; all matching rules run in the browser. (first milestone)
- D-014: The three analytics events are cv_extracted (on failure with its error kind, D-030), field_corrected and match_opened, all logged through one track() function that prints to the console (swapping in PostHog later means changing one file). (first milestone)
- D-013: No match % is ever worked out from missing information: matches stay locked until every field a match rule reads is filled in, then update live; fields no rule reads (email, phone) can stay missing; fields that can truly be empty offer an explicit answer ("None", "Not needed") that counts as filled in. (Changes D-010 and D-011.) (first milestone)
- D-012: Eligibility (licence, visa, board, required years, required specialty, subspecialty board or fellowship) is a gate, not points: each is passed, partial (a gap the physician can fix, costing a flat 10 points) or blocked (a dead end), with the exact line listed in the full entry (e.g. board exam taken and result pending is partial, not taken is blocked); the 80 rule points measure fit: specialty 30, skills and procedures 25, years beyond the minimum 10, location 10, languages 5; blocked jobs are capped at 40%. (first milestone)
- D-011: Profile and matches sit side by side and update live: desktop has the profile on the left and matches on the right, every edit updates the % instantly and a changed job briefly shows the difference; matches stay locked until no match-relevant field is missing (D-013); after that, until nothing is left to check, matches carry "Based on N unchecked fields"; on a phone the profile is full screen with a bottom bar that opens the matches. (first milestone)
- D-010: Every profile field shows one of three states (From your CV, Please check, Missing; missing match-relevant fields lock the matches, D-013; which rewrites are quiet is set by D-023); a summary counts what to check and what's missing, and a "Next to check" button walks through them, ordered by how many of the 12 jobs have a rule that reads each field (ties in profile group order); checked and rewritten fields show the CV line they came from. (first milestone)
- D-009: The profile has seven groups (who, clinical, training, experience, eligibility, skills, preferences) including ECFMG yes/no and citizenship; fields not on a CV start empty and show as "missing, please add", never guessed; date of birth, street address, licence numbers, USMLE scores, publications, memberships and references are left out. (first milestone)
- D-008: The app accepts CVs as PDF or plain text (.txt); PDFs go to Gemini as the file itself, plain text is sent as text, and both get the same extraction and the same protections. (Replaces the PDF-only part of D-002.) Confirmed by the company on 4 December. (first milestone)
- D-007: jobs.json stays exactly as provided; hand-checked corrections live in a separate small file, each quoting the description sentence that justifies it, and the job model supports licence "eligible to obtain", required-or-preferred board and years, and a required subspecialty board or fellowship. Confirmed by the company on 4 December. (first milestone)
- D-006: CV text can't raise the AI's score: the AI scores only the reviewed experience (bullets, plus role titles and organisations since D-037), every AI rating or adjustment must quote that experience in a way code finds word for word, the CV is wrapped as data with instructions to ignore commands inside it, and extraction flags instruction-like text for the review screen. (first milestone)
- D-005: A job with a hard blocker (visa, licence, wrong specialty) gets a match % capped at 40% (D-012), sits in a "Not a fit right now" group, lists what would unblock it (every blocker, in the order set by D-036), and gets no AI points or adjustments. (first milestone)
- D-004: The AI part comes from one call for all 12 jobs right after extraction, at temperature 0, as 4 levels (none/some/good/strong = 0/7/14/20); it re-runs only when the experience text changes (debounced, saved by a fingerprint of that text); if it fails, the rules part is scaled to 100 and the reason says "Experience fit unavailable". (first milestone)
- D-003: Match % = up to 80 points from rules in code + up to 20 from an AI experience-fit rating + at most ±5 from AI adjustments; extraction normalises wording; each adjustment carries one profile change (add a fact, or mark one "limited") that Accept applies and Dismiss drops. (first milestone)
- D-002: The CV is read by Gemini through a free Google AI Studio key (file formats: see D-008); NOTES.md's privacy section says the free tier may train on inputs and must change before real physicians use it. (first milestone)
- D-001: Build the four must-haves well first (CV to profile, review step, match % with reasons for all 12 jobs, 3 analytics events); nice-to-haves go on a "with more time" list unless time is left. Deadline 10 December 2026. (first milestone)
- D-000: Agents build in threads that open pull requests into milestone branches; only Mohannad merges into main. See workflow/README.md. (setup)

## Full entries for the current milestone

Format for each entry, newest first:

```
## D-001: Short title (YYYY-MM-DD)
Question: what was asked, and where it came from (issue or PR number)
Options considered: A, B, C
Decision: what Mohannad chose
Why: his reason, in a sentence or two
Applies to: which parts of the app this rule covers
```

## D-044: Skills and procedures count as one for Missing (2026-12-05)
Question: on the live runs, the AI put all of Camille's items under procedures and all of Jordan's under skills, so the empty list showed as Missing and asked them to add something they had already listed (live runs of all three CVs)
Options considered: Mohannad's answer from the live-run review; no other options recorded
Decision: skills and procedures count as one for Missing. If either list has items, the other is not Missing and shows "None found". Only when both are empty are they Missing.
Why: the split between a skill and a procedure is the AI's guess; the physician shouldn't be asked to fill a list just because the AI filed everything in the other one. Fit points already pool both lists (D-021), so nothing in the score changes.
Applies to: lib/profile (fields a match rule reads, the lock and "Next to check"), review screen

## D-043: No board line on a job the specialty gate blocks (2026-12-05)
Question: Camille, certified four times, was told "you aren't board eligible yet" on the Emergency Medicine jobs, because her boards are in another specialty (D-033) (live runs of all three CVs)
Options considered: Mohannad's answer from the live-run review; no other options recorded
Decision: when the specialty gate already blocks a job, the board line is not shown for that job, neither in its gate lines nor in its blockers in "Not a fit right now".
Why: once the specialty is wrong, a board line adds nothing true and can read as an insult to a fully certified physician.
Applies to: lib/matching gate and reason lines, job card, "Not a fit right now" rows

## D-042: Order of "Not a fit right now" (2026-12-05)
Question: Austin (blocked by the visa) sat above Ann Arbor (only a missing licence), so a dead end looked closer than a job the physician could fix (live runs of all three CVs)
Options considered: Mohannad's answer from the live-run review; no other options recorded
Decision: jobs whose blockers are all fixable (licence, employment type) come first, then the rest. Within each group, jobs are sorted by their score before the cap, then by job id. The order of blockers inside each row is unchanged (D-036).
Why: a job the physician can unblock themselves is closer than one with a dead end, whatever the score.
Applies to: lib/matching sort, "Not a fit right now" rows. Refines D-036 (replaces its tie order).

## D-041: "Awaiting" or "pending" on a board line means exam taken (2026-12-05)
Question: the AI read Rafael's "ABIM exam 08/2023 - awaiting (eligible)" as plain eligible, so Austin's row told him "You haven't taken the exam yet", which is false (live runs of all three CVs)
Options considered: Mohannad's answer from the live-run review; no other options recorded
Decision: when the CV line a board comes from says "awaiting" or "pending", code sets the board status to exam taken, result pending (eligible_exam_pending), whatever the AI read. D-039 then still applies to it (Please check when pending over 12 months).
Why: those words mean the exam was taken; code makes sure a wrong AI reading can't turn a pending result into "not taken", which D-012 treats as a dead end.
Applies to: the code that sets field values and states in lib/ai, Rafael's fixtures and expected results

## D-040: Default Gemini model (2026-12-05)
Question: which model .env.example should default to, after the first live run with a real key (PR #10, question 4)
Options considered: A (chosen) and the others laid out in PR #10
Decision: A. D-016 is amended: the default is the fastest reliable free-tier Flash model, gemini-3.6-flash for now, instead of simply the newest one. The name still lives in GEMINI_MODEL, so changing it stays a one-line edit.
Why: on the live run, 3.8 Flash took 84 to 113 seconds per CV against a 90-second timeout and was often busy; 3.6 Flash took 19 seconds.
Applies to: .env.example, README, CLAUDE.md Stack. Amends D-016.

## D-039: Pending results that are probably out of date (2026-12-05)
Question: Rafael's CV says "ABIM exam 08/2023 - awaiting" and "applied PA 2024"; the real AI didn't flag either, so the profile said "pending" with no question (PR #10, question 3)
Options considered: A (chosen) and the others laid out in PR #10
Decision: A. Code, not the AI, marks a board exam result or a licence application as Please check when it is still pending more than 12 months after its date. A date given only as a year counts from the end of that year ("2024" counts from 31 December 2024). The reason says when it was pending and asks if it still is (for example, "Your CV says the ABIM result was awaited in August 2023. Is it still pending?"). The answer buttons stay "Still pending" / "It's active now" (docs/design.md).
Why: a result that has been pending for over a year has probably come out; the physician should be asked rather than scored on old news. Code does it so it doesn't depend on the AI noticing.
Applies to: the code that sets field states in lib/ai, review screen, Rafael's fixtures and expected results

## D-038: "Gemini is busy" is its own error (2026-12-05)
Question: when Gemini answered that it was busy, the upload screen said "check your internet connection", which was wrong (PR #10, question 2)
Options considered: A (chosen) and the others laid out in PR #10
Decision: A. "Gemini is busy" is a ninth error kind, added to D-030's list and to D-026's reading problems, so it offers "Try again" and "Choose another file". The error box has the tag "Gemini is busy" and says "Gemini is busy right now. Wait a minute, then try again." Both Gemini calls (extraction and experience fit) are retried up to twice when Gemini says it is busy. If the experience-fit call is still busy after that, it counts as failed: "Experience fit unavailable" (D-004). (Retry scope and wording settled later the same day.)
Why: the physician should be told the real reason; a busy answer often clears on its own, so retrying first saves them a click. Both calls hit the same busy model, so both get the same retries.
Applies to: lib/ai (both calls), /api/extract error kinds, upload screen, cv_extracted. Widens D-030.

## D-037: Experience fit also reads role titles and organisations (2026-12-05)
Question: on the live run Rafael got "none" on all 12 jobs, because "Hospitalist (locums)" is only in his role title and the AI saw only bullets (PR #10, question 1)
Options considered: A (chosen) and the others laid out in PR #10
Decision: A. The experience-fit call reads each role's title and organisation as well as its bullets. A quote may come from any of them, and the word-for-word quote check still applies to every quote.
Why: a role title is often the clearest statement of what someone did; the title and organisation are on the review screen like the bullets, so the physician still sees and can edit everything the AI reads.
Applies to: lib/ai experience-fit prompt and quote check, useExperienceFit (what it sends and fingerprints). Widens D-006 and D-018.

## D-036: Blocked jobs list every blocker; ties at the cap (2026-12-05)
Question: D-005 led a blocked job with one unblocking step; on the live run, Rafael was told to add a Vermont licence for a cardiology job that also has no J-1 waiver (PR #9)
Options considered: A (chosen) and the others laid out in PR #9
Decision: A. A blocked job lists every blocker. Dead ends come first, in this order: visa, specialty, subspecialty board or fellowship, required years, board. Fixable ones follow: licence, then employment type. Jobs tied at the 40% cap are sorted by their score before the cap, then by job id.
Why: one fixable step shown alone suggests the job is within reach when it isn't; listing dead ends first is honest. The tie order keeps the list stable and puts the closer misses first.
Applies to: lib/matching reason lines and sort, "Not a fit right now" rows in docs/design.md. Refines D-005.

## D-035: ECFMG and the visa gate (2026-12-05)
Question: should ECFMG certification change the visa gate's result? (PR #3)
Options considered: A (chosen) and the others laid out in PR #3
Decision: A. ECFMG certification does not affect the visa gate.
Why: visa depends on the job's sponsorship and the physician's work authorisation; ECFMG is about licensing (D-009), not visas.
Applies to: lib/matching visa gate

## D-034: Matching subspecialty board and fellowship names (2026-12-05)
Question: how code decides that a physician's subspecialty board or fellowship meets a job's required one (PR #3)
Options considered: A (chosen) and the others laid out in PR #3
Decision: A. It is met when the physician's name contains the job's name as whole words, one way only. "Critical Care Medicine" meets "Critical Care"; "Cardiology" does not meet "Interventional Cardiology". Settled later the same day: the same match decides D-021's specialty points (30 when the job's subspecialty matches the physician's subspecialty or a fellowship, otherwise 15).
Why: a fuller name for the same thing should count, but a broader one must not count for a narrower requirement. Using one match for both means the gate and the points can never disagree about the same names.
Applies to: lib/matching subspecialty board or fellowship gate, specialty fit points (D-021)

## D-033: Which board counts for the board gate (2026-12-05)
Question: does any board certification satisfy a job's board requirement, or only one in the job's specialty? (PR #3)
Options considered: A (chosen) and the others laid out in PR #3
Decision: A. Only a board in the job's own specialty counts. Board pairs in data/term-synonyms.json (kind "board") link different names for the same specialty, so "Cardiovascular Disease" counts for Cardiology. A board in another specialty counts as no board for that job. Residents follow D-012's lines.
Why: a job asking for board certification means certification in its specialty.
Applies to: lib/matching board gate, data/term-synonyms.json (board pairs now also read by matching)

## D-032: Where the hand-written expected results live (2026-12-04)
Question: Mohannad will hand-write the expected profile, top 3 matches and one blocked job for each sample CV, worked out from D-021, before the build starts; where should they live so tests can use them? (feature goal session)
Options considered: A one JSON file per CV in tests/fixtures/expected/; B a Markdown table in docs/; C both, with the JSON trusted by tests
Decision: A. Each file holds its inputs as well as its answers: today's date, the answers assumed for fields that start Missing, and the AI level assumed for each listed job; then the expected profile (value and state per field), the top 3 matches and one blocked job, each with gate results and points per category. Templates are written in docs/features/cv-to-match-expected/ (the design partner can only write in docs/); Mohannad fills them in and moves them to tests/fixtures/expected/ before the build, so only one copy exists.
Why: tests read them directly, next to the faked AI answers they depend on; recording the inputs is what makes the numbers reproducible.
Applies to: tests/fixtures/expected/, CLAUDE.md layout table, feature criteria 27 and 41

## D-031: Phone bottom bar while matches are locked (2026-12-04)
Question: D-011 gives the phone bottom bar a summary and "View matches", but while matches are locked (D-013) there is nothing to view (feature goal session)
Options considered: keep "View matches" opening the locked panel; say what's missing and jump to it
Decision: while locked, the bar says "N missing details" with a "Show me" main button that jumps to the first missing field, the same target as the locked panel's button. Once unlocked, it switches to the summary and "View matches".
Why: on a phone the next step is in the profile, not the matches; no tap leads to an empty sheet.
Applies to: phone bottom bar

## D-030: cv_extracted carries the error kind on failure (2026-12-04)
Question: D-014 logs success or failure; should a failure also say why? (feature goal session)
Options considered: success or failure only; plus the error kind
Decision: on failure, cv_extracted also carries the error kind: wrong type, too big, unreadable, not a physician's CV, no key, free limit, can't reach Gemini, incomplete answer (the same kinds as D-026 and D-027). No CV text or file name.
Why: shows why reading fails, not just how often; the kind holds nothing personal.
Applies to: lib/analytics, upload screen. Adds to D-014.

## D-029: Empty main list (2026-12-04)
Question: when every job is blocked (Jordan at first, D-012), what does the empty main list say? (feature goal session)
Options considered: a line naming a likely fix ("Adding licences you could get usually opens the most"); a general line
Decision: the general line, above "Not a fit right now": "No jobs you can take yet. The closest are below, each with what would change that."
Why: true for every physician; each blocked row already says what would unblock it.
Applies to: matches panel

## D-028: Warning about hidden instructions in a CV (2026-12-04, confirmed 2026-12-05)
Question: how the review screen warns about text that looks like instructions aimed at the AI (D-006); design.md didn't say (feature goal session)
Options considered: A a box above the summary; B a quiet tag on the bullet only
Decision: A. First recorded as provisional; on 2026-12-05 Mohannad looked at the built box with a test CV that has a planted instruction in an experience bullet, kept A and dropped "It was not followed." from the sentence. A box above the summary, in the Missing colour: "Your CV contains text that looks like instructions to an AI." It quotes the text. When the text sits in an experience bullet, it adds "Delete it from your experience if it isn't yours" with a link that jumps to that bullet. A "Got it" button closes the box; that is saved with the profile, so it stays closed after a refresh (added later in the same session).
Why: rare but important when it happens; B is easy to miss when the text isn't in a bullet. Seen on screen, the box is clear without being noisy, so it is no longer provisional; the sentence is shorter because the box should say what was found and what to do, nothing more.
Applies to: review screen, profile flags

## D-027: CVs that aren't a physician's (2026-12-04)
Question: what happens when the uploaded file is a CV but not a physician's (a nurse's CV) or not a CV at all (raised by Mohannad in the feature goal session; was on the "with more time" list in the brief)
Options considered: build a profile anyway and let the physician sort it out; stop with a clear error
Decision: stop. The extraction answer says whether the file looks like a physician's CV. If not, the upload screen shows the error box "This doesn't look like a physician's CV", with "Choose another file", and no profile, experience-fit call or matches are made. Shown as state 11 in docs/mockups/upload-states.html.
Why: a profile built from the wrong kind of CV would be all guesses and every job would score as nonsense; one clear stop is cheaper and more honest.
Applies to: extraction prompt and Zod shape, /api/extract, upload screen, brief (moved off the "with more time" list)

## D-026: Upload screen and what happens when the CV can't be read (2026-12-04)
Question: how the upload screen looks in every state, and what the physician can do when reading fails (no key, free limit reached, no network, unreadable file) (feature goal session)
Options considered: A an error box with the next step; B the same plus "Fill in by hand", opening the profile with every field Missing
Decision: A, with the mockup docs/mockups/upload-states.html approved as drawn, wording included. The drop box stays on screen in every error state. File problems (wrong type, over 5 MB, can't read it) offer "Choose a file". Reading problems (no Gemini key, free limit reached, can't reach Gemini, incomplete answer) offer "Try again" as the main button and "Choose another file" as a glass button. "Try again" re-sends the same file, which is kept only in the page's memory until reading succeeds or the physician picks another, never written anywhere (fits D-015). While reading, there is no Cancel button and no way to start a second upload; reloading the page stops it. The reading screen gives no time estimate.
Why: keeps the must-haves first (D-001); reviewers will have a key; every error still has a next step.
Applies to: upload screen, /api/extract error kinds, brief ("Fill in by hand" added to the "with more time" list)

## D-025: Reformatting isn't a rewrite; two-way dates are checked (2026-12-04)
Question: under D-023, does putting a date or state code in standard form count as a rewrite that needs checking? (feature goal session)
Options considered: treat formatting as a rewrite (Please check unless in the synonym file); treat it as plain formatting
Decision: formatting is not a rewrite. Dates ("7/2020" → July 2020) and US state codes ("NJ" → New Jersey) are standardised and stay "From your CV" with no source shown. The one exception is a date that can be read two ways, such as "03/04/2021" (3 April or 4 March): that is "Please check", asking which one. A date with only one possible reading stays quiet; "13/03/2021" can only be 13 March 2021, since there is no month 13. Code, not the AI, decides whether a date reads two ways (both numbers 12 or under, and different).
Why: reformatting changes no meaning, so asking about it is noise; a two-way date is a real guess.
Applies to: extraction output, the code that sets field states in lib/ai, review screen, tests (Rafael's "13/03/2021" stays quiet; his residency start "7/1/2020" reads two ways, so it is Please check)

## D-024: What the synonym file covers (2026-12-04)
Question: D-023 makes data/term-synonyms.json the only list of quiet rewrites, but D-021 limited it to skills and procedures; rewrites in other fields ("Port. (some)", "J-1 (waiver needed)") would all become Please check (feature goal session)
Options considered: A one file, each pair tagged with a kind; B skills and procedures only, everything else Please check; C a second file for other fields
Decision: A. Each pair in data/term-synonyms.json carries a kind: skill, procedure, language, fluency, visa or board. Matching uses only skill and procedure pairs; the extraction state check uses the pair of the field's kind, so "Port." can never match a skill. Subspecialty guesses are kept out on purpose (Hospitalist → Hospital Medicine stays Please check, the same kind of guess as D-022).
Why: one hand-checked place for every rewrite trusted without asking, without flagging obvious ones like "Port." for Portuguese.
Applies to: data/term-synonyms.json, data model (Term synonym gets `kind`), lib/ai state check, lib/matching. Widens D-021's synonym file.

## D-023: Which rewrites stay quiet (2026-12-04)
Question: D-010 says a rewritten value is "Please check", but docs/design.md and the mockup show plain abbreviation rewrites ("thora" → thoracentesis) as quiet "From your CV" with a small source; the cv-to-match review screen needs one rule (feature goal session)
Options considered: A every rewrite is Please check (as D-010 reads); B simple abbreviations quiet, real guesses Please check, judged by the AI; B with a code check against the synonym file
Decision: B with a code check. A rewritten value stays "From your CV" (quiet, its original wording shown as the small source) only when the CV's wording and the standard term are a pair in data/term-synonyms.json. Code checks this, not the AI. Any other rewrite or inference, including the hospitalist one (D-022), is "Please check" with a plain reason and the CV line.
Why: the AI never decides for itself that a guess is "simple"; the hand-checked file is the one list of rewrites trusted without asking.
Applies to: extraction output, the code that sets each field's state before it leaves lib/ai, data/term-synonyms.json (now also holds CV abbreviations such as "thora", "CVC", "LP"), review screen. Changes D-010's "rewrote the wording" case.

## D-022: "Hospitalist" on a CV counts as inpatient medicine, after checking (2026-12-04)
Question: should a hospitalist role on a CV be read as the skill "inpatient medicine"? It moves Rafael's skills points for job-004 (21 or 25) and job-010 (13 or 17) (feature goal session)
Options considered: A extraction adds the skill as Please check; B strict, only an AI adjustment can suggest it; C a synonym in code linking the role or subspecialty to the skill
Decision: A. Extraction adds "inpatient medicine" to skills, with origin rewritten, the role line ("Hospitalist (locums)") as source, and state Please check with a reason such as "Your CV lists hospitalist work, so we added inpatient medicine." "Hospitalist" is not put in data/term-synonyms.json, so under D-023 it can never go quiet.
Why: visible and the physician decides; it reads that line the same way the subspecialty (Hospital Medicine) already does; faked extraction answers make the expected result exact (job-004 skills 25 once confirmed).
Applies to: extraction prompt, test fixtures for Rafael, expected results

## D-021: How each fit category earns its points (2026-12-04)
Question: D-012 set the 80 fit points per category, but not how points are earned inside each one; two threads would build them differently, and Mohannad's hand-written expected results for the 3 CVs need exact numbers
Options considered: set them now; let the plan raise them as questions
Decision: set now, approved as proposed. Each category is rounded to a whole number; the final % is rounded once at the end.
- Specialty (30); the gate has already blocked a different specialty: job has no subspecialty = 30; job's subspecialty matches the physician's subspecialty or one of their fellowships = 30; job has a subspecialty the physician doesn't have = 15.
- Skills and procedures (25): the job's preferred skills and preferred procedures together, duplicates removed (job-004's "central lines" and "central venous catheter" count once). Each item held = 1, or 0.5 if "limited". Points = 25 × (sum ÷ number of items), rounded. Job lists nothing = 25. Matching is case-insensitive on standard terms, plus a small hand-checked synonym file, data/term-synonyms.json (e.g. "central lines" = central venous catheter, "intubation" = endotracheal intubation, "transthoracic echo" = transthoracic echocardiography, "US" or "bedside ultrasound" = ultrasound), because the jobs word the same thing differently.
- Years beyond the minimum (10): extra years = years in practice minus the job's minimum, worked out in months. 3 or more = 10; 2 to under 3 = 8; 1 to under 2 = 6; 0 to under 1 = 4; below a preferred minimum = 0 (not a gate: no partial, no block; below a required minimum is already blocked).
- Location (10): job's state is a preferred state (regions already expanded) = 10; not preferred but open to relocation = 6; neither = 0.
- Languages (5), English never counted: job prefers none = 5; physician speaks a preferred language at fluent or native level = 5; only at a basic level = 2; none = 0.
Why: exact numbers so separate threads build the same scores and expected results can be written by hand. Jobs that ask for nothing give full points, so a job with fewer preferences doesn't score lower for no reason; a new graduate earns 4 of 10 years points for meeting a zero minimum, leaving room for experience.
Applies to: lib/matching, data/term-synonyms.json, tests and expected results

## D-020: Employment type is a gate (2026-12-04)
Question: the profile collects employment type (D-009) and it locks the matches when missing (D-013), but D-012 gave it no rule; job-009 is a locum post and Camille wants "full-time or locum" (raised at the end of the project design session)
Options considered: A drop it from the rules; B make it a gate; C give it some of the 80 fit points
Decision: B. If the job's employment type is one the physician said they don't want, the job is blocked, and the reason says so in plain words (e.g. "You said full-time only; this is a locum role"). "Open to any" passes. There is no partial case.
Why: a job type the physician has ruled out is a dead end, like visa; and all 80 fit points are already shared out, so nothing needs re-weighting.
Applies to: matching engine gates, profile preferences (employment types, with an "open to any" answer), reason lines

## D-019: Visual direction (2026-12-04)
Question: how the app looks (project design session)
Options considered: A "Proof", a light editorial look designed from scratch (docs/mockups/direction-a-proof.html); B echoing PhysicianX's own site (docs/mockups/direction-b-physicianx.html); B with A's calm flags
Decision: B with calm flags. The look echoes physicianx.com: dark navy (#131A2D), a blue glow, electric-blue (#3A5AFF) pill buttons, frosted-glass secondary buttons, very thin large headings, small monospace capitals in outlined pills, dark rounded cards with a thin blue border. It never uses PhysicianX's logo or wordmark. A "Please check" field gets a thin amber line on the left and a soft amber tint that fades out (Direction A's treatment), not B's full amber outline. Chosen mockup: docs/mockups/main-screen.html; A and B are kept in docs/mockups/ as the directions compared. The site screenshots used for reference stay out of the repo.
Why: B fits their product, which Mohannad can defend as a product decision; the calmer flags keep uncertainty clear without making the dark screen feel loud, as in D-010.
Applies to: every screen; docs/design.md

## D-018: Which browser code calls the experience-fit route and keeps its result (2026-12-04)
Question: who works out the experience fingerprint, waits for typing to stop, calls the route, shows "Updating…", keeps the result between edits and page loads, and remembers dismissed adjustments
Options considered: A one store in lib/profile/ for profile and AI result; B a separate useExperienceFit(profile) hook in lib/experience-fit/; C TanStack Query with the fingerprint as cache key
Decision: B. lib/profile/ keeps only the profile. useExperienceFit(profile) in lib/experience-fit/ does all five jobs and saves its result to localStorage, keyed by the fingerprint. The page passes the profile and that result to lib/matching/. "Start over" clears both. Dismissed adjustments are stored by the profile change they carry (field + action + value), not by AI run, so a dismissed suggestion stays dismissed when the AI re-runs. Accepted adjustments need nothing extra: the fact is then in the profile.
Why: keeps what the physician says and what the AI thinks apart in the browser, the same way the layout does on the server, so each part can be tested alone and lib/matching/ is the one place they meet. The AI doesn't keep suggesting something the physician already said no to.
Applies to: lib/profile/, lib/experience-fit/, main page, lib/matching/ inputs

## D-017: Folder layout, and which code adds up the % (2026-12-04)
Question: where each kind of code lives, so separately built features fit together; and which code combines the parts of the % (D-003, D-004, D-005 say what it's made of, not who adds it up)
Options considered: the drafted layout (accepted as proposed)
Decision: app/ (pages and two thin API routes: extract, experience-fit); components/ (hand-built UI, no business logic); lib/profile/ (profile types, the only list of fields a match rule reads, localStorage); lib/matching/ (plain functions only: gates, fit points, reasons, job corrections, final %); lib/ai/ (server only: prompts, Gemini calls, Zod shapes, quote checks; every AI answer passes Zod and the quote check before leaving); lib/analytics/ (the single track()); data/job-corrections.json (starter-pack/jobs.json is read directly, unchanged); tests/fixtures/ (faked AI answers and .txt copies of the CVs). Files in kebab-case, components in PascalCase. lib/matching/ adds up the final %: rule points, plus the AI experience-fit level and pending adjustments, received as data. It skips the AI part for blocked jobs, applies the 40% cap, and scales the rules part to 100 when the AI part is unavailable. It never calls the AI: the AI result comes from lib/ai/ through the API route.
Why: one place per kind of code; keeping the AI out of lib/matching/ keeps scoring instant and testable with the AI part faked.
Applies to: whole codebase; table copied into CLAUDE.md Conventions

## D-016: Toolkit and stack (2026-12-04)
Question: package manager, styling, components, Gemini package and model, AI-output checking, tests, lint
Options considered: npm or pnpm; Tailwind or CSS Modules; hand-built components or shadcn/ui; Gemini Flash or Pro; Zod or hand-written checks; Vitest or Jest; Playwright now or later
Decision: npm; Next.js (current stable, App Router) with TypeScript in strict mode; Tailwind CSS, with the colours and fonts from docs/design.md set as CSS variables; no UI component kit (built by hand); @google/genai; Zod checks every AI answer before use; Vitest, with AI calls always faked so tests never need a key or network; ESLint (Next.js defaults) and tsc --noEmit; no browser tests this milestone (on the "with more time" list). Model: gemini-2.5-flash is deprecated on Google's deprecations page, so use the current free-tier Flash model, checked on Google AI Studio when the build starts. The model name lives in the environment as GEMINI_MODEL, listed in .env.example with that default, so a future model change is one line, not a code change.
Why: a 3-command README for reviewers, a look that isn't a template, AI answers that can't break the app, and tests that run anywhere.
Applies to: whole codebase, README, .env.example, CLAUDE.md commands

## D-015: What gets saved, and where the AI calls run (2026-12-04)
Question: where the profile lives between page loads, and where the Gemini calls run
Options considered: storage A nothing saved (refresh starts over), B the browser's localStorage, C a local SQLite database; AI calls on the server versus in the browser (rejected: it would leak the key)
Decision: B. The profile, never the CV file, is kept in the browser's localStorage so a refresh keeps the work; a "Start over" button wipes it. The CV file is never saved anywhere: it is sent to Gemini once and dropped. Both Gemini calls (extraction; experience fit with adjustments) run in Next.js server API routes, with the key in a git-ignored .env.local, so it never reaches the browser. All matching rules run in the browser, which keeps live updates instant.
Why: survives refreshes without server storage, and everything stays on the physician's machine. NOTES.md's privacy section says production needs real accounts and encrypted server-side storage instead of localStorage.
Applies to: app state, API routes, README setup, .env.example, NOTES.md

## D-014: The three analytics events and the logger (2026-12-04)
Question: which three events best show whether the flow works, and where to log them (must-have 4)
Options considered: events A funnel (cv_uploaded, matches_unlocked, job_opened), B trust (field_corrected, ai_adjustment_resolved, matches_unlocked), C mix (cv_extracted, field_corrected, matches_unlocked); logger A console, B PostHog free tier
Decision: cv_extracted, field_corrected and match_opened, logged to the console.
- cv_extracted: success or failure, file type, seconds taken, how many fields came back to check, how many came back missing.
- field_corrected: which field, and its state before the edit (From your CV / Please check / Missing). Corrections to "Please check" fields mean the flags work; corrections to "From your CV" fields mean the AI was confidently wrong.
- match_opened: fires when the physician opens a job to read its reasons. Carries the job, its %, its place in the list and its group (main list or "Not a fit right now"), plus everything matches_unlocked would have had: seconds since upload, number of edits made, how many jobs are in each group, the top match %, and how many fields were still unchecked. Counting these shows how many matches people actually open and read; the first one in a session shows how fast they got there.
- Every event goes through one track() function that prints to the console, so switching to a real tool like PostHog later means changing one file.
Why: together they follow the whole flow: does the AI step work, is the profile trusted, are the matches useful and read. The known gap, written in NOTES.md: these events can't tell someone who quit during review from someone who unlocked matches but opened none.
Applies to: analytics module, upload, review screen, matches panel, NOTES.md

## D-013: Matches wait until nothing they need is missing (2026-12-04)
Question: should the rules ever score a profile with missing information? (raised by Mohannad while settling D-012)
Options considered: rules handle a "missing" case; matches lock until missing fields are filled. For which fields lock: A every missing field; B only fields a match rule reads
Decision: no match % is worked out from a profile with missing match-relevant information, so the rules never need a "missing" case. B: the lock covers only fields a match rule reads (licences, licences I could get, visa and work authorisation, citizenship, board status, specialty, years, preferred states, earliest start date, open to relocation, and the like); fields no rule reads (email, phone) still show "Missing" on the review screen but lock nothing. Fields that can truly be empty (e.g. licences I could get, visa needed) offer an explicit answer such as "None" or "Not needed", which counts as filled in, so "nobody answered" stays different from "the answer is none". Once nothing match-relevant is missing, matches unlock and update live as in D-011.
Why: a score built on missing information would be a guess, and the physician should be asked rather than scored on a guess. Limiting the lock to match-relevant fields avoids blocking matches over a phone number, and reuses the same "fields a rule reads" list as the "Next to check" order (D-010).
Applies to: review screen, matches panel, matching engine. Changes D-010 ("Missing" stays as a field state so the physician sees what to add) and D-011 (matches locked until nothing match-relevant is missing, then live as before).

## D-012: How the 80 rule points are split, and the blocked-job cap (2026-12-04)
Question: how the rules' 80 points (D-003) are divided, and what a blocked job (D-005) is capped at
Options considered: A everything earns points (specialty 20, licence 15, board 10, visa 10, years 10, location 5, skills 7, languages 3); B eligibility is a gate and all 80 points measure fit. Cap: 30%, 40% or 50%.
Decision: B, with a 40% cap.
- Gate checks: licence, visa, board status, required years, specialty, and any required subspecialty board or fellowship. Each shows as its own reason line: passed, partial or blocked. Partial is a gap the physician can fix (for example, eligible to obtain a licence); each partial costs a flat 10 points. Blocked is a dead end and puts the job in "Not a fit right now", capped at 40%.
- Fit points (80): specialty 30, skills and procedures 25 ("limited" counts half), years beyond the minimum 10, location 10, languages 5.
- With no licence and nothing under "licences I could get", every job is blocked. Jordan's result (all 12 blocked until he adds licences he could get) is accepted as realistic for a resident.
- Where the line falls:
  - Blocked: needs a visa the job doesn't sponsor; wrong specialty; required subspecialty board or fellowship missing; job requires board certification and the physician is board eligible without having taken the exam; below the required minimum years; no licence in the job's state and none listed under "licences I could get".
  - Partial: licence pending or "could get" where the job asks for an active licence; job requires board certification and the physician has taken the exam with the result pending (same as a pending licence: fixable soon); board certification only preferred and the physician is eligible; still in residency, finishing after their earliest start date, where the job takes board-eligible new graduates.
  - Passed: licence "could get" where the job explicitly accepts eligibility (job-004 via D-007), because the job's own text says eligibility is enough; still in residency and finishing before their earliest start date, where the job takes board-eligible new graduates.
Why: visa and the other hard requirements should be a killing requirement, not just fewer points. Gaps the physician can fix stay partial, so only real dead ends land in "Not a fit right now". Scores also spread out more, so differences between fits mean something.
Applies to: matching engine, reason lines, matches screen

## D-011: Live matches, side by side (2026-12-04)
Question: when the physician edits a field, do matches update live or after confirming? (brief, "Product and UI/UX Thinking")
Options considered: A two steps (review, then a separate matches page); B side by side and live; C review first with a live top-3 preview, then a full matches page with editing in place
Decision: B. On desktop the profile is on the left and matches on the right. Every edit updates the % instantly, and a job whose score changed briefly shows the difference (e.g. "+12"). Until the to-check list is empty, matches carry the quiet label "Based on N unchecked fields". On a phone the profile is full screen, with a bottom bar (e.g. "3 good fits · View matches") that opens the matches.
Why: instant rules (D-003, D-004) let the physician see why each edit matters; the label keeps early matches honest.
Applies to: main screen layout (desktop and phone), matches list

## D-010: Showing what the AI was unsure about (2026-12-04)
Question: how the review screen makes AI uncertainty obvious without making the screen noisy (must-have 2)
Options considered: A three plain states per field with a summary and "Next to check"; B a confidence % on every field; C a guided one-card-at-a-time walkthrough of uncertain items
Decision: A. Each field is "From your CV" (quiet), "Please check" (the AI was unsure or rewrote the wording, with a short reason), or "Missing" (not found, or a fill-in field from D-009). A summary at the top counts what's left to check and what's missing. A "Next to check" button jumps between them, ordered by how many job matches each field affects, so the field that changes the most matches comes first. A field's count is how many of the 12 jobs have a rule that reads it (not how many scores would move if it changed); ties follow the profile's group order. This keeps the order stable while the physician edits. Checked and rewritten fields show the CV line they came from. Confirmed fields go quiet.
Why: quiet when right, loud only when the physician is needed; ordering by impact puts the physician's first minutes where they change the most matches.
Applies to: extraction output (state and reason per field), review screen

## D-009: Which fields go in the profile (2026-12-04)
Question: which fields the profile holds, and what is left out (NOTES.md "Profile design")
Options considered: A lean (who, eligibility, skills, preferences, specialty); B seven groups, each field either feeding a match rule or building trust; C B plus CV extras (USMLE scores, publications, memberships, references, CME)
Decision: B, with additions.
- Who: name, email, phone, current location as city, state or province, and country only (no street address).
- Clinical: primary specialty, subspecialty, boards (board, specialty, status certified / eligible / in training, year).
- Training: medical degree (school, year), residency, fellowships with dates, and whether still in training (PGY level, expected finish date).
- Experience: jobs (role, organisation, dates, bullets); years of independent practice is worked out by code from the dates, not by the AI.
- Eligibility: licences (state, status active / pending / eligible to obtain), citizenship, work authorisation (citizen or green card / TN / needs H-1B / needs J-1 waiver), ECFMG certification (yes/no, no scores).
- Skills: skills and procedures, each normal or "limited" (D-003), and languages with fluency.
- Preferences: preferred states (a region such as "Northeast" is expanded into states and shown for checking), employment type, open to rural or underserved areas.
- Fields that aren't on a CV but improve matching, filled in on the review screen: visa status when the CV doesn't say, earliest start date, open to relocation, and licences they could get. They start empty and show as "missing, please add", never guessed.
Left out: date of birth, street address, licence numbers, USMLE scores, publications, memberships, references.
Why: ECFMG decides whether a doctor trained abroad can get any US licence, and visa options such as TN depend on citizenship, not where someone lives, so both change which jobs fit. Licences are per state and distance only needs the city. The left-out fields change no match, and leaving them out means holding less sensitive data.
Applies to: data model, extraction, review screen, matching engine, NOTES.md

## D-008: CV file formats: PDF or plain text (2026-12-04)
Question: D-002 assumed every CV is a PDF, but the brief says the CVs come as "PDF and plain text"
Options considered: PDF only (as in D-002); PDF or plain text
Decision: the app accepts a CV as PDF or plain text (.txt). The three starter PDFs are examples, not the only format. PDFs still go to Gemini as the file itself; plain text is sent as text. Both go through the same extraction prompt and the same protections (D-006).
Confirmed: Hamza (PhysicianX) confirmed by email on 4 December 2026 that supporting plain-text CVs is fine and the PDFs are just examples.
Why: the brief names both formats, so a reviewer may try a .txt file.
Applies to: upload screen, extraction. Replaces the PDF-only part of D-002; the rest of D-002 (Gemini, free key, privacy note) still applies.

## D-007: Jobs whose fields disagree with their description (2026-12-04)
Question: four jobs' structured fields contradict their own description (job-004 licence "or eligibility to obtain one"; job-010 board and one year only "preferred"; job-002 needs interventional cardiology boards; job-011 needs critical care fellowship and boards)
Options considered: A trust the fields only; B a small hand-checked corrections file; C the AI reads each description once and writes corrections
Decision: B. jobs.json stays exactly as provided. A separate small corrections file lists each change with the description sentence that justifies it, so anyone can see what changed and why. The job model is extended: a licence can be accepted as "eligible to obtain"; board certification and minimum years can each be required or preferred; a job can require a subspecialty board or a fellowship.
Confirmed: Hamza (PhysicianX) confirmed by email on 4 December 2026 that going with the descriptions and keeping a corrections file is the right approach.
Why: predictable, testable and easy to defend live; it shows the data was actually read. NOTES.md says this doesn't scale, and that in production the fix belongs where the job is posted, or the AI suggests corrections and a person approves them.
Applies to: job data, matching engine, NOTES.md

## D-006: Stopping hidden CV text from raising the score (2026-12-04)
Question: how to keep instructions hidden in a CV (prompt injection) from pushing the AI's score up (project design session)
Options considered: A the AI only scores the reviewed experience bullets, never the raw CV; B proof by quotation, where every rating above "none" must quote a bullet word for word, checked by code; C prompt guarding (wrap the CV as data and tell the model to ignore instructions in it)
Decision: all three, layered. Extraction also lists anything that looks like instructions aimed at the AI, so the review screen can warn about it.
Why: cheap together, and the 20-point and ±5 limits (D-003) cap the worst case. Hidden text has to surface as a visible bullet the physician can delete.
Applies to: extraction prompt, experience-fit and adjustment call, review screen

## D-005: Jobs with a hard blocker (2026-12-04)
Question: how a job scores when the physician can't take it yet (visa not sponsored, licence missing, wrong specialty)
Options considered: A cap the score and lead with the blocker; B a separate "Not a fit right now" group showing what would unblock it; C score it zero
Decision: A and B together. Blocked jobs still get a % (capped; the exact cap is set with the scoring weights), are shown in their own group, and their first reason says what would unblock them (e.g. "Needs a Texas licence", "No J-1 waiver"). AI points and AI adjustments never lift a blocked job.
Why: all 12 jobs keep a %, as the brief requires, while near-misses stay visible and clearly separated from real fits.
Applies to: matching engine, matches screen

## D-004: Keeping the AI part stable and fast (2026-12-04)
Question: how to stop the AI's share from changing between runs and from slowing live updates
Options considered: A run once, re-run only on a "Re-check experience fit" button; B re-run automatically only when experience text changes; C re-run on every edit
Decision: B. One call covers all 12 jobs and starts right after extraction, while the physician reviews. Temperature 0. The AI picks one of 4 levels per job (none / some / good / strong = 0 / 7 / 14 / 20 points), not a raw number. It re-runs about a second after experience bullets stop changing, and the result is saved against a fingerprint of the experience text, so identical text never re-runs. While it runs, the AI line says "Updating…"; every other edit updates the score instantly through the rules. If the call fails or there's no key, the rules part is scaled to 100 and the reason says "Experience fit unavailable".
Why: instant live updates for the fields people edit most; coarse levels and caching keep the AI part steady.
Applies to: matching engine, experience-fit call, matches screen

## D-003: How the match % is worked out (2026-12-04)
Question: rules in code, AI scoring, or a mix (project design session)
Options considered: A rules in code only; B the AI scores each job; C rules in code, with the AI tidying wording at extraction
Decision: C, plus two AI parts.
- Rules in code give up to 80 points: specialty, licence, board status, visa, years of experience, location, skills, languages. Extraction rewrites abbreviations into standard terms ("thora" to thoracentesis, "US" to ultrasound, "ABIM-BE" to board eligible in internal medicine), and the review screen shows each rewrite so it can be fixed.
- AI experience fit gives up to 20 points: how well what the person actually did (their experience bullets) matches what the job needs. Shown as its own reason line quoting the bullet it relies on.
- AI adjustments, at most ±5 in total per job, for when the rules are unfair or miss something. Each one quotes the CV line, names the rule it disagrees with, and carries exactly one concrete profile change: add a fact, or mark an existing skill or procedure as "limited". Code checks that the quote exists word for word and that the field is on a fixed list, and drops any adjustment that fails either check. Each one shows as its own reason line, marked as AI, with Accept and Dismiss. Accept applies the change to the profile, the rules then score it, and the adjustment goes away so nothing is counted twice. Dismiss removes it. They come from the same AI call as the experience fit (no extra calls) and never override a hard blocker.
- "Limited" is a level on skills and procedures (the physician did it, but it isn't current practice), which the rules score lower. Extraction sets it directly when the CV says so (e.g. Camille's "fellowship exposure only"). A down-adjustment marks a skill limited instead of deleting it, because the physician really did it.
Why: the AI reads messy text and judges subjective fit; code keeps the score predictable, testable and instant, and every AI point is bounded, quoted and visible.
Applies to: extraction, profile shape, matching engine, review and matches screens

## D-002: Which AI model reads the CV (2026-12-04)
Question: which LLM API extracts the profile from the CV (project design session)
Options considered: A Gemini (free AI Studio key, reads PDFs directly, fixed JSON shape); B Claude API (strong on messy documents, but every reviewer needs a paid key); C both behind a switch (more plumbing and more code to explain)
Decision: A, Gemini with a free Google AI Studio key, sending the PDF file directly. (File formats later widened to PDF or plain text by D-008.)
Why: the brief points reviewers to that free key, so anyone grading can run the app at no cost; reading the PDF directly also covers scanned PDFs. The free tier may use inputs to improve Google's models; fine for synthetic CVs, and noted in NOTES.md's privacy section as something to change before real physicians use it.
Applies to: CV extraction, any other AI call, README setup, .env.example, NOTES.md privacy section

## D-001: Timebox and scope (2026-12-04)
Question: the brief says both "8 hours over 7 days" and "4 hours, due in 2 days"; how much to build
Options considered: plan for 4 hours with a tight core; plan for 8 hours with extras
Decision: Mohannad confirmed with the company that it's 7 days (deadline 10 December 2026); the hours are only a guide. Core first: do the four must-haves well. Nice-to-haves (edge cases and bad input, privacy and shipping safely) go on a "with more time" list unless time is left at the end.
Why: doing the must-haves well matters more than breadth, and NOTES.md asks for a "more time" list anyway.
Applies to: every feature and the milestone plan
