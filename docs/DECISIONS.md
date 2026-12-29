# Decisions

## Made
- 2026-12-30: the new design from pull request #1 (a friend of the owner) is the look of the site. Violet is the default colour; grey, blue, green and amber stay in Settings. The examiner has a woman version for women's voices.
- React + TypeScript + Vite and Spring Boot. Thymeleaf rejected.
- PostgreSQL. REST, not GraphQL. No vector database in version 1.
- Ready-made question bank; AI only judges typed answers.
- The app must work with AI switched off.

- Standalone app, open to everyone, including under-18s.
- AI provider: Groq (checked December 2026, recheck at step 5.1).
  - Its agreement requires the account holder to be 18+. If under-18s use the app, the app owner is responsible for the law on their data.
  - It says inputs and outputs are not used for training without permission. Turn on zero data retention if available.
  - https://console.groq.com/docs/legal/services-agreement
  - Gemini rejected: its terms bar apps likely to be accessed by under-18s.
  - Ollama stays as a local option for development.

## Children's data (India, DPDP Act)
- Under 18 counts as a child. Verifiable parental consent duties start 13 May 2027.
- No ads, tracking or behaviour profiling of children. Get legal advice on whether progress tracking and spaced revision are affected.
- Get legal advice before public launch. Until then, test only with adults.

## Open
- Hosting and monthly budget.
- Email service for verification and reset.
- How to verify a parent.

## Made during the first build (2026-12-25)
- You asked for several steps at once with no approval pauses, so the one-step rule and screen-outline approval were skipped for this build.
- Java 21, Spring Boot 4.2.1. Local database on port 5433 (5432 was already in use). App name "Grindly".
- "Partly" counts as a miss for revision. A question knows-early (before due) does not advance. After the 30-day step it leaves the schedule.
- A topic is weak below 70% (Knew = 1, Partly = 0.5), using the latest rating per question.
- Self-rating: the student ticks the key points covered; viva follow-ups use those ticks (or the AI's marks).
- Draft questions are visible only in the dev profile.
- Under-18 sign-up is built but OFF (MINORS_ENABLED=false). The emailed parent approval is NOT verifiable consent under the DPDP Act.
- Retention: unconfirmed 7 days, waiting for parent 14 days, unused 24 months, backups 30 days. Change in application.yml.
- AI: any OpenAI-compatible endpoint; Groq needs AI_API_KEY and AI_MODEL, otherwise the app uses self-rating.
- Lombok added. Rate limiting is our own small class, not a library.

## Waiting on you
1. Review docs/SCHEMA.md (1.1) and the questions in content/dbms, then set "status": "approved" (3.2). Topic list: Basics, ER Model, Relational Model, SQL, Normalization, Transactions, Concurrency Control, Indexing, Storage and Query Processing, Recovery.
2. Groq account and key, then model choice and a terms recheck (5.1). Grade 30 answers by hand (5.3).
3. Hosting and monthly budget (8.1), domain, email service (SMTP).
4. Parent verification method, and legal advice, before under-18s or public launch.
5. Give it to 10 adult students (4.4).

## Voice answers (2026-12-26)
- Asked for by the owner, so part of phase 12 was built early: the question is read aloud and answers can be spoken, using the browser's own speech features. No audio reaches or is stored by our server.
- Open (12.1): some browsers send audio to Google or Microsoft. Decide on consent for under-18s before turning MINORS_ENABLED on.

## Conversational viva (2026-12-27)
- Owner asked for a flowing viva. In Viva and "Viva tomorrow", the AI's marking now counts as the rating (all points = knew, some = partly, none = didn't), with no self-rating step. Java still decides; the model only lists covered points and says a short reply. Practice mode is unchanged.
- Providers: Groq (openai/gpt-oss-120b), then Cloudflare Workers AI (llama-3.3-70b), then OpenRouter if a key and model are set. A rate-limited one is skipped for a minute. If all fail, the student marks that answer themselves.
- Open: Cloudflare's use of inputs for training was not confirmed; check before real users. Grading accuracy (step 5.3) is untested.
- Edge's own recognition often fails, so the app then records and sends the audio to Groq Whisper (Cloudflare backup). Nothing is stored. Refused for under-18 accounts until consent for audio is decided.

## Viva as a call (2026-12-27)
- Owner approved: choose Speak or Type once before joining, a call screen with no transcript, marks only after the call. Captions exist but are off, for students who cannot hear the examiner.
- Three quiet seconds end a spoken answer. "Repeat the question" and "I don't know" are understood as requests, not marked as answers.
- The camera is optional and stays on the device. It is never recorded or sent.
- If AI marking is unavailable, the student marks the answer inside the call.
- Later: use the same call for job interviews once there are interview questions.
- Colours: the owner rejected the warm cream theme and picked, from four samples, white pages with a dark grey call and blue buttons.
- Pages are light by default and ignore the device dark mode unless the student picks Dark or Device in Settings: the owner uses dark mode and had been judging an automatic dark version nobody had chosen.
- The owner liked all four colour samples, so all are offered in Settings. Grey stays the default.

## Natural voice, pacing and quick try (2026-12-27)
- The examiner speaks with Deepgram Aura-1 (voice "orion") through the existing Cloudflare account. Aura-2 took 4 to 6 seconds in one test and costs twice as much. If it fails, the device voice takes over.
- Fixed lines are files in frontend/public/voice, made by frontend/scripts/voice.mjs. Questions are generated once and kept in voice_clip. Only replies are generated each time.
- Cost: 1,364 neurons per 1,000 characters (Cloudflare price list) from the shared free 10,000 a day, about 7,300 characters. Not enough for many real users: before launch, pay or host a free voice model.
- Open: check Cloudflare's and Deepgram's terms on keeping generated audio before launch.
- Pacing: 2 seconds of quiet ends a full answer, 2.8 a short one, longer if the sentence is unfinished. The examiner says "okay" while marking, nudges a silent student twice, and cuts in after about 40 seconds of talking.
- The student cannot talk over the examiner: through loudspeakers the examiner would interrupt itself.
- "Quick try" is a two-question viva with no follow-ups, for testing without using up the AI limits.

## Follow-ups from the student's own answer (2026-12-27)
- Owner's request. The marking call also returns one follow-up and the answer the AI expects (`ask`). It costs no extra call. Unsafe, empty or repeated ones are dropped in code and the viva goes on without them.
- Order: the AI's follow-up first, then a written one, at most two per question. A quick try has one in all. No follow-up to a follow-up.
- The expected answer is AI-written and unreviewed, so the summary says it can be wrong. It never counts towards weak topics or revision.
- Prompt lesson: calling the field "answer" made the model copy the student's answer; it is now "correct".
- Pacing slowed after feedback: 2.8 to 3.5 seconds of quiet ends an answer, short varied beats before replies and new questions, cutting in after 50 seconds.
- Not built: cutting in when the student goes off topic, which needs marking while they speak.

## The examiner's voice is Kokoro (2026-12-27)
- The owner listened to eight samples and liked Aura-2 Apollo, Aura-2 Thalia and Kokoro Michael. Kokoro "am_michael" was chosen: free, no daily limit, no other company involved. This replaces Cloudflare Aura-1 as the first choice; Aura-1 stays as the stand-in.
- It runs as its own small service (voice/), reachable only by the backend. About 0.7 GB of memory and 1 second a line on the owner's PC. A small server will be slower: measure before choosing hosting (step 8.1).
- voice/spoken.mjs rewrites text for speaking: "Hmm" is dropped (read as "ham"), 1:N becomes "one to many", 3NF "third normal form".
- kokoro-js 1.2.1 was last updated in May 2025. npm audit reports high-severity issues in sharp (images) and tar (install only), with no fix for sharp. The service handles neither images nor archives and is not public. Check again before launch.
- Licence: the pronunciation part contains GPL-3.0 code. It stays in the separate service and is not given to users. Confirm in the legal review.

## The Kokoro voice is now Fable (2026-12-27)
- After 16 more samples the owner picked, in this order: Supertonic M3, Aura-2 Thalia, Aura-2 Hermes, Kokoro Fable, Aura-2 Draco, Aura-2 Helena.
- Supertonic M3 was tried first (faster, lighter) but dropped or garbled words: "ON DELETE CASCADE" lost a word, and DML and BCNF came out wrong. More steps, slower speed and other spellings did not fix it. An examiner must be understood, so it was rejected.
- Fable ("bm_fable", British) read ten test lines correctly. It replaces Michael; same service and licence. The Aura-2 voices have a daily limit.
- VOICE_NAME is part of the key for kept questions, so a new voice never plays old recordings. Change it together with the voice in voice/server.mjs, then rerun frontend/scripts/voice.mjs.

## Interrupting the examiner and a faster pace (2026-12-27)
- Half a second of talking over the examiner stops it. Over a question, the words are the answer (or "repeat" or "skip"). Over a greeting or a reply, it lets the student finish and carries on; those words are not used.
- The last 0.8 to 1.6 seconds of sound are kept while the examiner talks, so the first words are not lost.
- Loudspeakers can feed the examiner back into the microphone. The browser removes most of it, the bar is higher while the examiner talks, and a transcript that matches the question is taken as echo: the question is asked again and interrupting is off for that call. It also goes off after two false alarms.
- An interruption always uses the server for speech-to-text, which counts towards the shared limit of 10 a minute.
- Pace, because it sounded read from a page: speed 0.95 to 1.12, silence around each clip cut, an answer ends after 1.7 to 2.2 seconds of quiet (was 2.8 to 3.5), shorter pauses before replies and questions. This replaces the slower rhythm above.

## Fairer viva marking (2026-12-27)
- Before, one missed point out of three made a good answer "Partly". Now in a viva two thirds or more is "Knew it", less is "Partly", none is "To learn". Missed points are still shown and still asked as follow-ups. This replaces "all points = knew" above.
- The AI is told to be generous with wording but never to count a point that is not touched or is wrong.
- Whisper gets a fixed list of database terms as a hint. Add to it (SpeechService.TERMS) with each new subject.

## A choice of examiner voices (2026-12-27)
- 29 free Kokoro voices and four Aura-2 voices the owner liked (Thalia, Helena, Hermes, Draco), listed in backend/src/main/resources/voices.json. Fable stays the default. The choice is kept on the device, like the theme.
- Left out: bm_george and hm_psi (misread "ON DELETE CASCADE"), am_santa (a novelty).
- Three Hindi voices speak English with an Indian accent. kokoro-js does not allow this itself, so voice/server.mjs replaces its private voice check. Look at this again when kokoro-js is updated.
- Aura-2 has a daily limit. When it is used up, a free voice of the same gender takes over. Questions are kept, so mostly replies use the limit.
- The voice service sends MP3 made with lamejs (LGPL-3.0), which stays in that service. Each voice keeps its own copy of a question: at most a few hundred MB in the database if every voice is used for every question.

## Levels, timed vivas and the revision pile (2026-12-30)
- Levels have our own names: Warm-up, Internal, External, Grill, Topper. Times are Quick (5 min), Standard (10), Long (20). Names live only in frontend/src/features/viva/levels.ts; the server knows numbers.
- Our code moves the level, not the AI, so it is the same for everyone: three good main answers in a row go up, two poor ones go down. A follow-up only makes up for a miss (owner, 2026-12-30: stepping up was too easy). Rules in practice/Ladder.java.
- The AI words the follow-ups. Its manner follows the level: gentle with a simpler stepping-stone question (1-2), normal (3), pushing (4-5). Follow-ups in a row: 1, 1, 1, 2, 3.
- The server keeps the time. Leaving the call pauses it, one answer never counts for more than three minutes, and the answer in progress always counts.
- A Long viva can use most of a student's 40 AI-marked answers a day. After that they mark themselves, as before.
- The pile is what the student saved plus what they missed. Taking a question off removes both. "Quick try" keeps its two questions.
- This replaces the 10-question viva and the difficulty filter for vivas; practice keeps the filter.
