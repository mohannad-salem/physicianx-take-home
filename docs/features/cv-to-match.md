# Feature: CV to match

Goal: a physician drops in their CV (PDF or .txt), checks a profile that only asks about what the AI wasn't sure of or couldn't find, and sees a match % with plain reasons for all 12 jobs, updating live as they edit. This is the whole first milestone: the four must-haves of D-001.

Follows docs/design.md, docs/mockups/upload-states.html (upload) and docs/mockups/main-screen.html (profile and matches). Decisions D-000 to D-044 apply; numbers below refer to them.

## Acceptance criteria

### Upload and reading (D-008, D-015, D-026, D-027)
1. With no saved profile, the app opens on the upload screen ("Start with your CV"). With a saved profile, it opens on the main screen with that profile.
2. A PDF or .txt file up to 5 MB can be chosen or dropped. A PDF goes to Gemini as the file; a .txt goes as text. Both go through the same extraction and protections.
3. A file of another type, or over 5 MB, is refused in the browser before any call, with the matching error from upload-states.html.
4. While reading, the screen shows the three steps from design.md, the file name and size, and a seconds counter. No second upload can start, and there is no Cancel button and no time estimate.
5. Each reading failure shows its own error box, with the wording from upload-states.html: can't read it, no Gemini key, free limit reached, can't reach Gemini, incomplete answer, Gemini is busy (D-038; tag "Gemini is busy", message "Gemini is busy right now. Wait a minute, then try again."; retried up to twice before it shows, and never shown as a connection problem). "Try again" re-sends the same file from page memory; the file is never written to localStorage, disk or the server.
6. If extraction says the file doesn't look like a physician's CV, the screen shows "This doesn't look like a physician's CV" with "Choose another file". No profile is saved, no experience-fit call is made, and no matches are shown.
7. No error ever shows raw error text, a stack trace or a status code.

### Profile and field states (D-009, D-010, D-022 to D-025)
8. The profile has the seven groups from D-009 and holds none of the left-out fields (date of birth, street address, licence numbers, USMLE scores, publications, memberships, references).
9. Every field is From your CV, Please check (with a reason and the CV line it came from) or Missing. Fields a CV rarely has (work authorisation when unstated, earliest start date, open to relocation, licences I could get, employment types) start Missing, never guessed.
10. A rewrite stays From your CV, with its original wording shown as the source, only when that pair (of the field's kind) is in data/term-synonyms.json. Code checks this. Example: Rafael's "thora" → Thoracentesis is quiet.
11. Any other rewrite or inference is Please check. Example: Rafael's "Hospitalist (locums)" adds the skill "Inpatient medicine" as Please check, with that line as its source (D-022). The subspecialty "Hospital Medicine" read from the same line is also Please check (D-024).
12. Dates and US state codes are put in standard form without being flagged. A date that reads two ways is Please check, asking which one: Rafael's residency start "7/1/2020" (1 July or 7 January). A date with only one reading stays quiet: Rafael's "13/03/2021" is 13 March 2021. Code decides which dates read two ways (both numbers 12 or under and different), tested with "03/04/2021" as well.
13. Years in practice are worked out by code from the dates after training, never by the AI.
14. Extraction expands a region in preferred states (e.g. "Northeast") into states, shown as Please check.
15. Camille's interventional cardiology exposure is marked "limited" (D-003), not a normal skill. Jordan's "US" is read as ultrasound.
42. Code marks a board exam result or licence application as Please check when it is still pending more than 12 months after its date; a year-only date counts from the end of that year. The reason says when it was pending and asks if it still is (D-039). With today at 2026-12-05: Rafael's "ABIM exam 08/2023 - awaiting" and "applied PA 2024" are both Please check, whatever the AI said; a result pending since 2026-06 stays quiet.
47. When the CV line a board comes from says "awaiting" or "pending", code sets that board's status to exam taken, result pending, whatever the AI read (D-041). Example: Rafael's "ABIM exam 08/2023 - awaiting (eligible)" is exam taken, result pending even when the faked AI answer says plain eligible, so no job tells him he hasn't taken the exam.
49. Skills and procedures count as one for Missing (D-044): if either list has items, the other is not Missing and shows "None found", and it doesn't lock the matches. Only when both are empty are they Missing. Examples: Camille (all items under procedures) and Jordan (all under skills) are not asked to add the empty list.
50. Extraction splits a combined item into separate items: "Stress echocardiography and exercise stress testing" becomes "Stress echocardiography" and "Exercise stress testing".

### Review (D-010, D-028)
16. The summary shows "N to check" and "N missing" and one quiet sentence. "Next to check" scrolls to the next unanswered field, ordered by how many of the 12 jobs have a rule that reads it, ties in group order, and gives it a soft amber ring.
17. Each Please check field has two answer buttons fitted to the question ("That's right" / "Change", "Still pending" / "It's active now"). Answering makes it quiet and lowers the count.
18. Every edit is saved to localStorage at once. A refresh or Back keeps everything typed.
19. If extraction found text that looks like instructions to the AI, the warning box from D-028 appears above the summary with the sentence "Your CV contains text that looks like instructions to an AI." (nothing more), the quoted text, "Delete it from your experience if it isn't yours" as a link to the bullet when it is in one, and "Got it". After "Got it" it stays closed, including after a refresh.
20. "Start over" asks for confirmation in place ("This clears your profile from this browser. Start over?" / "Clear and start over" / "Keep my profile"), then clears the profile, experience-fit results and dismissals, and returns to the upload screen.

### Locked matches (D-013)
21. While any field a match rule reads is Missing, the matches panel shows its title and "Add N missing details to see your matches" with a button that jumps to the first missing field. No % is shown anywhere, not even greyed out.
22. Fields no rule reads (email, phone) can stay Missing without locking. Fields that can truly be empty accept an explicit answer ("None", "Not needed") that counts as filled in.
23. The list of fields a rule reads is defined once in lib/profile and drives both the lock and the "Next to check" order.

### Matches (D-003, D-004, D-005, D-011, D-012, D-017, D-018, D-020, D-021, D-029)
24. Once unlocked, all 12 jobs have a %. Jobs that pass every gate are in the main list, highest first; blocked jobs are in "Not a fit right now" as compact rows, each listing every blocker: dead ends first (visa, specialty, subspecialty board or fellowship, required years, board), then fixable ones (licence, employment type) (D-036). The rows list jobs whose blockers are all fixable first, then the rest; within each, by score before the cap, then job id (D-042). Examples: Rafael's cardiology job with no J-1 waiver and no Vermont licence shows the visa blocker before the licence one; Ann Arbor (only a missing licence) sits above Austin (blocked by the visa).
25. Gates (licence, visa, board, required years, specialty, required subspecialty board or fellowship, employment type) follow the exact lines in D-012 and D-020: each passed, partial (−10) or blocked. Blocked jobs get no AI points or adjustments and are capped at 40%.
43. Only a board in the job's own specialty counts for the board gate; board pairs in data/term-synonyms.json link names, so "Cardiovascular Disease" counts for Cardiology. A board in another specialty counts as none for that job. Residents follow D-012 (D-033).
44. A required subspecialty board or fellowship is met when the physician's name contains the job's as whole words, one way only: "Critical Care Medicine" meets "Critical Care"; "Cardiology" does not meet "Interventional Cardiology" (D-034). The same match decides the specialty fit points: a "Cardiology" physician gets 15, not 30, for a job whose subspecialty is Interventional Cardiology.
45. ECFMG certification never changes the visa gate result (D-035).
48. When the specialty gate blocks a job, that job shows no board line, neither in its gate lines nor in its blockers (D-043). Example: Camille's Emergency Medicine rows never say she isn't board eligible.
51. Every reason line addresses the physician as "you" in plain words. No reason ever shows a code name (such as in_training or eligible_exam_pending) or the word "candidate".
26. Fit points follow D-021 exactly. Each category is rounded; the final % is rounded once and kept between 0 and 100.
27. The results in tests/fixtures/expected/ (D-032) are reproduced exactly: for each CV, the expected profile, the top 3 matches and the blocked job, with every gate result and category's points. If code and file disagree, the worker raises needs-decision and never edits the file. Worked example, to be checked against Mohannad's file: with today fixed at 2026-12-04, Rafael's fixture profile (Florida under licences I could get, employment types "open to any") and a faked experience fit of "good" for job-004 with no adjustments: job-004 shows 94% (rules 80, AI 14). Removing "Inpatient medicine" from his skills drops skills to 21 and job-004 to 90%.
28. Job corrections from data/job-corrections.json apply (D-007); starter-pack/jobs.json is never changed. E.g. job-004 passes the licence gate for a physician who lists Florida under licences they could get.
29. Every edit updates the % at once; a job whose % changed shows "+N" or "−N" for 1.6 s. The list never animates its order.
30. Until nothing is left to check, the panel shows "Based on N unchecked fields" in amber.
31. When no job is in the main list, the panel says "No jobs you can take yet. The closest are below, each with what would change that." (D-029).
32. Opening a job card shows "CAN YOU TAKE IT" gate lines, "HOW WELL IT FITS" lines with points out of the maximum, and the AI box with the experience-fit level and the quoted bullet.

### AI experience fit and adjustments (D-003, D-004, D-006, D-018)
33. One call for all 12 jobs starts right after extraction, at temperature 0, with only the experience (each role's title, organisation and bullets) and the jobs (D-037). It re-runs about a second after that experience stops changing, never for identical text (fingerprint), and shows "Updating…" on the AI line while running.
46. A quote may come from a role title, an organisation or a bullet, and must still be found word for word (D-037). Example: a "good" rating for job-004 quoting "Hospitalist (locums)" from Rafael's role title is kept.
34. A level above "none" without a word-for-word quote becomes "none"; an adjustment whose quote isn't found or whose field isn't on the fixed list is dropped; adjustments total at most ±5 per job.
35. Accept applies the adjustment's change through lib/profile (origin "accepted_ai") and the adjustment disappears; Dismiss hides it, and a re-run never shows the same change again.
36. If the call fails (including still busy after two retries, D-038) or there is no key, the rules part is scaled to 100 and the AI line says "Experience fit unavailable". The rest of the screen keeps working.

### Analytics (D-014, D-030)
37. cv_extracted fires once per upload with success or failure, file type, seconds taken, number of fields to check and missing, and on failure the error kind.
38. field_corrected fires when an edit changes a value, with the field and its state before the edit.
39. match_opened fires when a job card or blocked row is opened, with the job, its %, place, group, seconds since upload, number of edits, jobs per group, top %, and unchecked fields left.
40. All three go through the one track() in lib/analytics. No CV text, name, email, phone or file name is ever in an event.

### README (brief deliverable, D-016)
52. The README runs the app in 3 commands or fewer: install (`npm install`), copy `.env.example` to `.env.local` and add a Gemini key, start (`npm run dev`). It has one line saying that on Windows PowerShell, `npm.cmd` is used instead of `npm`.

### Tests (D-016)
41. Tests use faked AI answers for the 3 CVs from tests/fixtures/ and never need a key or the network. They cover criteria 10 to 13, 25 to 28 (including every file in tests/fixtures/expected/), 34 and 35, 42 to 49, 51, and the three brief checks: Rafael's best fit is job-004, Camille isn't credited for interventional cardiology, Jordan's "US" is ultrasound.

## Screens

- **Upload** (docs/mockups/upload-states.html, states 1, 2): label pill "YOUR CV", "Start with your CV", the drop box with "Choose a file", "PDF or .txt, up to 5 MB · Sent once to Google Gemini to read it · Never saved". A file dragged over the box gives a solid accent border and "Drop to read it".
- **Reading** (state 3): file name and size, seconds counter, the three steps with thin bars, "Next, you'll see your profile with anything to check marked." Reduced motion: bars still, no sliding.
- **Upload errors** (states 4 to 11, plus Gemini is busy, not yet drawn): the drop box stays; the error box sits under it with its tag, message, next step and button. File problems: "Choose a file". Reading problems, including Gemini is busy: "Try again" (main) and "Choose another file" (glass). Not a physician's CV: "Choose another file".
- **Review, the profile column** (main-screen.html, left): name, "read in N s", summary strip, the hidden-instructions box when needed (D-028), seven groups with each field in its state. After answering a check: the field goes quiet and the count drops; undo by "Change". After an edit: saved at once; undo by editing again. Next: "Next to check" until both counts are 0, then the summary says so.
- **Locked matches** (right column, or the phone sheet): label pill, "Your matches", "Add N missing details to see your matches", and a button to the first missing field. No %.
- **Matches** (main-screen.html, right): "Based on N unchecked fields" while any are left; job cards (closed and open) in the main list; the empty-list line when the main list has none; "Not a fit right now" compact rows, each with every blocker in the D-036 order, rows ordered as in D-042, and no board line on a specialty-blocked job (D-043); the meter legend. The AI line shows "Updating…" while re-running and "Experience fit unavailable" when it failed.
- **Phone, under 900px:** the profile full screen, a sticky bottom bar with a short summary and "View matches", and the matches as a full-screen sheet with "Close". While matches are locked, the bar says "N missing details" with "Show me", which jumps to the first missing field (D-031).
- **Start over:** the in-place confirmation from design.md, never a browser pop-up.
- Check: double taps (upload can't start twice; Accept can't apply twice), no raw error text, the phone keyboard never covers the field being typed in, Back and refresh never lose typed input, dark and light themes, reduced motion, 44px tap targets, every % has an accessible name ("94 percent match").

## Out of scope
- "Fill in by hand" when a CV can't be read (D-026); scanned-PDF quality checks.
- Accounts, server storage, a paid Gemini tier (D-002, D-015); PostHog (D-014); Playwright tests (D-016).
- Applying to or saving jobs; jobs beyond the 12; AI-suggested job corrections (D-007).
