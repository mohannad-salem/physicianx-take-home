# Data model

The most important thing to get right early; changes here ripple everywhere. Any change to this file is a design decision and goes through Mohannad.

All data lives in the browser (D-015) except the job files, which ship with the app. Types live in `lib/profile` (profile) and `lib/matching` (jobs, results).

## Entities

| Entity | Key fields | Notes |
| --- | --- | --- |
| **Profile** | `who`, `clinical`, `training`, `experience`, `eligibility`, `skills`, `preferences`, `flags` | The physician's facts (D-009). Saved in localStorage. Never holds the CV file, date of birth, street address, licence numbers, USMLE scores, publications, memberships or references. |
| **Field** (wraps every profile value) | `value`, `state`, `reason`, `source`, `origin` | `state`: `from_cv` / `check` / `missing` (D-010). `reason`: short plain words, only when `check`. `source`: the CV line it came from. `origin`: `cv` / `rewritten` (with the original wording) / `added_by_you` / `accepted_ai`. A `rewritten` field is `from_cv` only when the original wording and the value are a pair in `data/term-synonyms.json`, checked by code; otherwise it is `check` (D-023). Fields that can truly be empty also accept the explicit answer `none` (D-013). |
| **Job** | as in `starter-pack/jobs.json`: `id`, `title`, `specialty`, `subspecialty`, `employmentType`, `organization`, `location`, `requiredLicenses`, `boardRequirement`, `visaSponsorship`, `minYearsExperience`, `preferredSkills`, `preferredProcedures`, `preferredLanguages`, `description` | Read unchanged (D-007) |
| **Job correction** | `jobId`, `change`, `quote` | In `data/job-corrections.json`. Changes are limited to the extended job model: licence accepted as `eligible_to_obtain`; board and minimum years each `required` or `preferred`; `requiresSubspecialtyBoard` or `requiresFellowship` (D-007). `quote` is the description sentence that justifies it. |
| **Term synonym** | `kind` (skill / procedure / language / fluency / visa / board), `term`, `sameAs[]` | In `data/term-synonyms.json`, hand-checked. Lets skills and procedures match when jobs and CVs word the same thing differently (D-021; fit points use only skill and procedure pairs), links board names for the board gate ("Cardiovascular Disease" = Cardiology, kind `board`, D-033), and is the only list of rewrites that stay quiet ("thora", "CVC", "LP", "Port.", "J-1 (waiver needed)"; D-023, D-024). Never holds subspecialty guesses or "hospitalist" (D-022, D-024). Read-only. |
| **Experience-fit result** | `fingerprint`, `perJob: { jobId, level, quote }[]`, `adjustments[]`, `status` | Owned by `useExperienceFit` (D-018), saved in localStorage by fingerprint. The fingerprint and the call cover each role's title, organisation and bullets; `quote` may come from any of them (D-037). `level`: none / some / good / strong = 0 / 7 / 14 / 20. `status`: ready / updating / unavailable. |
| **Adjustment** | `jobId`, `points` (−5 to +5), `quote`, `ruleDisagreedWith`, `change: { field, action: add or mark_limited, value }` | Dropped by `lib/ai` if the quote isn't word for word in the bullets or the field isn't on the fixed list (D-003, D-006). |
| **Dismissal** | `field`, `action`, `value` | Stored with the experience-fit result; any adjustment carrying the same change is hidden, across re-runs (D-018). |
| **Match result** | `jobId`, `percent`, `group` (main or not_a_fit_now), `gates[]`, `fitLines[]`, `aiLine`, `adjustments[]`, `rank` | Worked out by `lib/matching` on every change; never stored. For a blocked job, `gates[]` lists every blocker, dead ends first (visa, specialty, subspecialty board or fellowship, required years, board), then fixable ones (licence, employment type). When the specialty gate blocks, no board gate is listed (D-043). `rank` among blocked jobs: all-fixable blockers first, then the rest; within each, score before the cap, then job id (D-042). |
| **Analytics event** | `name`, `data`, `at` | `cv_extracted` (with `errorKind` on failure, D-030, including Gemini is busy, D-038), `field_corrected`, `match_opened` (D-014). No personal details in `data`. |

### Profile groups

| Group | Fields | Read by a match rule? |
| --- | --- | --- |
| Who | name, email, phone, current location (city, state or province, country) | Location: no (preferences decide). Name, email, phone: no. |
| Clinical | primary specialty, subspecialty, boards[] (board, specialty, status: certified / eligible_exam_pending / eligible / in_training, year) | Yes |
| Training | medical degree (school, year), residency (program, specialty, start, end), fellowships[] (specialty, start, end), in training (yes/no, PGY level, expected finish date) | In-training status, finish date, fellowships: yes. Degree: no. |
| Experience | jobs[] (role, organisation, start, end, bullets[]); years in practice (worked out by code from the dates after training) | Years: yes. Bullets: by the AI experience fit only. |
| Eligibility | licences[] (state, status: active / pending), licences I could get[] (states, or `none`), citizenship, work authorisation (citizen_or_green_card / tn / needs_h1b / needs_j1_waiver / other), ECFMG certified (yes/no) | Yes |
| Skills | skills[] and procedures[] (name, level: normal / limited), languages[] (name, fluency) | Yes |
| Preferences | preferred states[] (regions such as "Northeast" expanded into states and shown for checking), open to relocation (yes/no), employment types[] (full_time / locum_tenens / part_time, or `open_to_any`; a gate, D-020), earliest start date, open to rural or underserved (yes/no) | All except rural/underserved: yes |
| Flags | suspected instructions found in the CV[] (quote) | No; shown as a warning on the review screen (D-006) |

Fields filled in on the review screen because a CV rarely has them (D-009): work authorisation when the CV doesn't say, earliest start date, open to relocation, licences I could get. They start as `missing`, never guessed.

When a board's source line says "awaiting" or "pending", code sets its status to `eligible_exam_pending`, whatever the AI read (D-041).

Skills and procedures count as one for Missing: if either list has items, the other is not `missing` and shows "None found"; only both empty are `missing` (D-044). A combined item on the CV ("Stress echocardiography and exercise stress testing") is extracted as separate items.

A board with status `eligible_exam_pending` or a licence with status `pending` is set to `check` by code when its date is more than 12 months before today; a year-only date counts from the end of that year (D-039).

**Fields a match rule reads** (lock the matches when missing, D-013; drive the "Next to check" order, D-010): specialty, subspecialty, boards, in training and finish date, fellowships, years in practice, licences, licences I could get, citizenship, work authorisation, ECFMG, skills and procedures (one entry, D-044), languages, preferred states, open to relocation, employment types, earliest start date. Defined once in `lib/profile`.

## Relationships

- One profile per browser. One experience-fit result per experience fingerprint.
- Each job has zero or more corrections. The matching engine reads job + its corrections as one corrected job.
- Each match result belongs to one job and is derived from: profile + corrected job + the experience-fit result for that job (+ dismissals).
- An accepted adjustment becomes a normal profile change (origin `accepted_ai`) and stops being an adjustment.

## Who can see or change what

- One kind of user: the physician, on their own machine. Only they see or change their profile.
- The AI can only *suggest* changes (adjustments); only the physician's Accept applies them.
- Job data and corrections are read-only in the app.
- "Start over" deletes the profile, the experience-fit results and dismissals from localStorage.
