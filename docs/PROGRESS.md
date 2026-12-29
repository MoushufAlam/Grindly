# Progress

Current step: waiting on owner review (see "Waiting on you" in DECISIONS.md)
Blocked by: question approval, AI key, hosting choice, legal advice

## Log (newest first)
Entry format: date | step | what was done | how it was checked | what is next

2026-12-30 | Harder climb, applied questions, new time names (owner request) | Three good answers per level up; 20 draft DBMS scenario, tricky and code questions with code shown on screen (V7); Quick, Standard, Long | Backend, unit and phone browser tests; SQL answers run on PostgreSQL; a code question in a typed call on computer and phone | owner reviews the 20 questions
2026-12-30 | Levels, timed vivas, revision pile (owner request) | Five named levels that move with the answers; 5, 10 or 20 minutes instead of 10 questions; Save for later and a Revise page | Backend, unit and phone browser tests; typed vivas on the real AI going up, going down and running out of time; a spoken call using Skip; screens photographed on computer and phone | owner tries it with a real microphone
2026-12-30 | New design merged (owner request) | Pull request #1 design; colour choices and voice choice kept; woman examiner; fixed boxed call, phone layout and the browser test | Backend, voice, unit and browser tests; every screen photographed on computer and phone | owner tries it
2026-12-28 | 7.3 (partial) | 100 Operating Systems drafts in 5 topics | All 100 imported into the local database; facts NOT verified against a textbook; topic list not yet approved by owner | owner reviews; CN, Java, DSA
2026-12-27 | Choice of 33 examiner voices (owner request) | Men and women, each with a play button, in Settings and the lobby; sound is now MP3, about a tenth of the size; samples of 3D examiners made for the owner | All tests; 32 voices read four hard lines, two misread and left out; all 33 samples transcribed correctly; a call in a woman's voice | owner tries the voices; a video examiner is parked in PRODUCT.md, Later
2026-12-27 | Fairer marking, no odd-sounding "Okay" (owner feedback) | Two thirds of the points is "Knew it"; the summary says how many were covered; speech-to-text gets database terms as hints; "Okay" lines reworded and only after longer answers | All tests; 14 answers marked by the real AI; a spoken quick try reading model answers aloud | owner tries it again
2026-12-27 | Interrupting the examiner, conversational pace (owner request) | Talking over the examiner stops it and the words count as the answer; faster speech, shorter pauses, plainer lines | Backend, unit, voice and phone tests; four calls in Edge with made audio (interrupting a question, the greeting, a cough, echo); all lines transcribed back | owner tries it with a real microphone and with loudspeakers
2026-12-27 | "I don't know" and countdown (owner feedback) | More ways of saying "I don't know" are understood; examiner no longer sounds unsure itself; pause countdown and hints removed from the call | Backend, unit and phone tests; six answers on the real AI; spoken quick try in Edge | owner decides on interrupting the examiner
2026-12-27 | Examiner voice is now Fable (owner request) | Supertonic tried and rejected for garbled words; fixed lines re-recorded | Backend, unit and phone tests; ten lines and a full spoken quick try transcribed correctly | owner tries it with a real microphone
2026-12-27 | Human-sounding voice (owner chose from samples) | Kokoro in its own service; text rewritten for speaking | Unit and backend tests; eight lines transcribed back; spoken quick try in Edge; container run once | owner tries it; hosting needs about 1 GB more memory
2026-12-27 | AI follow-ups, slower rhythm (owner request) | One follow-up made from the answer, varied pauses | Backend and unit tests; six sample answers on the real AI; one full spoken quick try in Edge with recorded audio | choose a more natural voice
2026-12-27 | voice, pacing, quick try (owner request) | Natural voice, nudges, cutting in, two-question try | Backend and unit tests; three spoken calls in Edge with recorded audio (normal, silent, rambling) | owner tries it with a real microphone
2026-12-27 | redesign (owner request) | Warm theme; viva is now a lobby, a call and marks afterwards | Unit tests, phone browser test, one spoken answer in Edge with recorded audio; no real microphone yet | owner tries it with a real microphone
2026-12-25 | 8.2-8.5 | Production images, Caddy HTTPS, backup, restore, health alert, admin command, export, retention | Ran the production stack locally; restored a backup with matching counts; alert reached a local webhook (not yet a real channel); promoted an admin; deletion tests | hosting (8.1)
2026-12-25 | 7.1 | Self security review | docs/SECURITY_REVIEW.md | outside review before launch
2026-12-25 | 1.2-6.2 | Practice, accounts, import, admin, revision, progress, AI evaluator with fallback, viva, frontend | 32 backend tests on real PostgreSQL, 2 frontend unit tests, Playwright: sign up to full viva at 360px. AI tested against a fake server only | real-phone check; Groq key
2026-12-25 | 3.2 (partial) | 100 DBMS drafts in 5 batches | Importer validation passed; facts NOT verified against a textbook | your review
2026-12-25 | 0.1-0.2 | Project, Docker Compose, CI workflow | Apps start and connect; CI has not run on GitHub yet | push when you want

Not done: 3.2 approval, 4.4, 5.1, 5.3, 7.2 (partial: no error tracking, accessibility not audited, legal text is draft), 7.3, 8.1, 8.6, phases 9 and later.
