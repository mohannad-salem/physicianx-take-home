# Product brief

Owner: Mohannad. Drafted with the design partner; every line here is a decision Mohannad made.

Context: the PhysicianX Dev Intern take-home, "CV to Profile & Job Match". Due 10 December 2026 (D-001). Runs locally only; no deploy.

## Who it's for

A US-bound physician who already has a CV and is short on time: an attending looking to move (Camille), a doctor trained abroad who needs a visa (Rafael), or a resident finishing training (Jordan). The people grading it run it on their own machine with a free Gemini key.

## The problem

Physicians don't want to fill in a long job profile from scratch. They want to drop in their CV, trust what comes out, and see straight away which jobs fit them and why. A score they can't explain, or a profile with silent AI mistakes, breaks that trust.

## Version one features

1. **CV to structured profile.** Upload a CV as PDF or plain text (D-008). Gemini reads it (D-002) into a seven-group profile (D-009), rewriting abbreviations into standard terms and marking each field as from your CV, please check, or missing.
2. **A review step that builds trust.** The profile and matches sit side by side (D-011). Only fields that need the physician stand out, with the CV line they came from and a plain reason; "Next to check" walks through them in order of impact (D-010). Fields that aren't on a CV (start date, relocation, licences they could get, visa status when unstated) are asked for, never guessed.
3. **A match % for all 12 jobs, with plain reasons.** Rules in code decide whether the physician can take the job (gates) and how well it fits (80 points); an AI experience-fit rating adds up to 20, and AI suggestions can move it by at most ±5, each one quoted and accept-or-dismiss (D-003, D-012). Blocked jobs are capped at 40% and grouped under "Not a fit right now" with what would unblock them (D-005). Matches unlock once nothing they need is missing, then update live as the physician edits (D-013).
4. **Three analytics events.** `cv_extracted`, `field_corrected` and `match_opened`, logged to the console through one `track()` function (D-014).

Deliverables the company asked for, alongside the app: README (runs in 3 commands or fewer, with `.env.example`), NOTES.md (one page), a 3 to 5 minute video.

## Out of scope for version one

On the "with more time" list (D-001):
- Full handling of edge cases beyond what the design already covers: scanned-PDF quality checks. (A CV that isn't a physician's is handled in version one, D-027.)
- "Fill in by hand" when a CV can't be read (D-026).
- Privacy and production readiness: accounts, encrypted server-side storage instead of localStorage, a paid Gemini tier that doesn't train on inputs (D-002, D-015).
- A real analytics tool (PostHog) instead of the console logger.
- Browser end-to-end tests (Playwright) (D-016).
- Applying to jobs, saving jobs, job search beyond the 12 sample jobs.
- AI-suggested job corrections approved by a person, instead of the hand-checked corrections file (D-007).

## How we'll know it works

- **It works and it's fast:** `cv_extracted` succeeds for all three sample CVs (and their .txt versions), and the first `match_opened` in a session comes soon after upload.
- **It's trusted:** few `field_corrected` events on fields marked "From your CV" (the AI was confidently wrong), compared with corrections on "Please check" fields (the flags did their job).
- **The matches make sense on the sample data:** Rafael's best fit is job-004 (Florida, J-1 waiver site); Camille isn't credited for interventional cardiology; Jordan's "US" is read as ultrasound.
