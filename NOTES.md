# NOTES

## 1. Approach

I read the included files line by line and found 4 jobs in jobs.json whose fields contradict their own descriptions. I emailed Hamza the problem with my chosen fix, and he confirmed it.

I planned the basic flow of the app, wrote down every design choice, and wrote the expected results for all 3 CVs as an answer key. I then used a team of AI agents to execute the plan. Tests and a reviewer agent checked every pull request, and I made every design call. Live testing caught what faked tests couldn't, like the newest Gemini model often returning "busy" errors due to demand, so I switched to a similar, more available model.

About 60% of my time went to planning and documentation.


## 2. Profile design

Every field either feeds a match rule or helps the physician trust the profile.
A few things jobs need aren't on a CV, like states you could get licensed in, your earliest start date and whether you'd relocate. Those start as missing and the review asks for them, because guessing would make the match % wrong. I left out date of birth, street address, and licence numbers because no match rule reads them, and they're sensitive data I'd rather not hold.


## 3. Inspiration

I started from PhysicianX's own site and borrowed its look: the dark navy background, blue pill buttons and thin headings. I also looked at LinkedIn, Workday and Indeed's job application flows to see what information they treat as necessary. I intentionally left out confidence percentages on fields: three plain states (from your CV, Please check, Missing) tell a physician what to do, and a percentage doesn't.

## 4. Tradeoffs

- Rules vs AI: I decided 80 points will come from code and 20 from the AI judging experience. 100% rules can't read "ran the cath lab for 3 years", and a bigger AI share would make the score harder to explain and repeat.
- Gates vs points: visa, licence, specialty and a few more either pass, cost 10 points if fixable, or cap the job at 40%. A perfect skills match means nothing if you can't legally work there.

## 5. What I decided not to do

I built the 4 must-haves and only added extras that made the demo stronger. I decided against accounts, a database and applying to jobs. None of them make a match more accurate or a profile easier to trust, and that's what the brief asked for. The profile lives in the browser and the CV file is never saved, so nothing sensitive sits on our server.

## 6. Measuring success

I picked one event for each step of the flow. cv_extracted (upload: did it work, how long it took, how much was flagged), field_corrected (review: which fields the AI gets wrong), match_opened (match: which jobs people open, and at what %). If corrections drop and match opens rise, the flow is working.

The % works as described in Tradeoffs.

The weak spots are AI variance and strict skill matching. The AI can read the same CV slightly differently each run, so the review step flags the fields it's unsure about and lets the physician fix them. As it is now, skills must match exactly, so a job asking for "echocardiography" doesn't count "transthoracic echocardiography"; that's on purpose, because a false match is worse than a missed one.

## 7. More time

- Another day: a skills hierarchy, because strict matching is a reason a good match could get scored lower than it should.
- Another week: testing with real physicians, because everything so far was tested on 3 synthetic CVs. Then accounts and a secure server, so profiles are saved safely instead of only in the browser.

## AI tools

Claude Code was my main AI tool. One agent helped me plan and record decisions, others built each part in parallel, and a reviewer agent checked every pull request. Gemini 3.6 Flash reads the CVs, and Codex gave a final review (I chose to fix 6 of its 7 findings).

The biggest correction I made: the AI wanted to score jobs even with missing information. I steered it to make sure every field a match depends on was filled in before showing matches, and that changed the whole review step.
