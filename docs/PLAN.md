# Plan

Format: step | model | done when

## Phase 0: Setup
- [x] 0.1 Check tools, create backend, frontend, Docker Compose | Sonnet | both apps start and the database connects
- [x] 0.2 CI running tests and builds | Sonnet | a clean checkout passes

## Phase 1: Thin slice
- [ ] 1.1 Schema and first migration | Opus | migration runs on an empty database, ER description reviewed by me
- [x] 1.2 Five DBMS questions, one page: answer, see model answer, self-rate | Sonnet | works in a phone-sized browser, answer hidden before submit

## Phase 2: Accounts
- [x] 2.1 Register, login, refresh, logout, delete account | Opus | tests cover wrong password, expired token, another user's data
- [x] 2.2 Frontend auth pages and protected routes | Sonnet | Playwright happy path passes
- [x] 2.3 Email verification and password reset | Opus | links expire and work only once
- [x] 2.4 Age check and parent consent design and build | Opus | an under-18 account stores only what consent needs until a parent approves

## Phase 3: Content
- [x] 3.1 JSON schema and validating importer | Sonnet | bad files rejected with a clear message, re-import makes no duplicates
- [ ] 3.2 First 100 DBMS questions, in batches of 20 | Sonnet | I have reviewed and approved every batch
- [x] 3.3 Admin: list, hide, reports | Sonnet | non-admins get 403

## Phase 4: Practice and progress
- [x] 4.1 Topic sessions with difficulty | Sonnet | no repeats within a session
- [x] 4.2 Spaced revision | Sonnet | tests with a fixed clock prove the intervals
- [x] 4.3 History, weak topics, report button | Sonnet | numbers match test data
- [ ] 4.4 Give it to 10 adult students (18+) | - | feedback written into PROGRESS.md

## Phase 5: AI feedback
- [ ] 5.1 Set up Groq, choose a model, recheck terms and limits | Opus | decision recorded
- [x] 5.2 Evaluator, limits, fallback | Opus | app works with the key removed and on a forced 429
- [ ] 5.3 Test marking on 30 answers I graded by hand | Sonnet | agreement reported, I accept it

## Phase 6: Viva
- [x] 6.1 Viva sessions and follow-ups | Opus | tests cover missed and covered paths
- [x] 6.2 Viva screen, summary, "Viva tomorrow" mode | Sonnet | full viva works on a phone

## Phase 7: Harden
- [x] 7.1 Security review and rate limits | Opus | findings fixed or recorded
- [ ] 7.2 Errors, logging, loading and empty states, accessibility, privacy notice, terms of use | Sonnet | checklist passes
- [ ] 7.3 Add OS, CN, Java, DSA questions | Sonnet | each batch reviewed

## Phase 8: Deploy
- [ ] 8.1 Choose hosting and monthly budget | Opus | decision recorded
- [x] 8.2 Dockerfiles, HTTPS, secrets, backups | Opus | a backup has been restored successfully

## Phase 8b: Operations and launch (read OPERATIONS.md)
- [x] 8.3 First admin command | Opus | cannot be run through the web
- [x] 8.4 Monitoring, alerts, runbook | Sonnet | a forced failure sends an alert
- [x] 8.5 Data export, retention, deletion | Opus | tests show deleted data is gone
- [ ] 8.6 Launch checklist | Opus | every box ticked

# After launch
Start only after version 1 is used by students. Reorder by their feedback. Before each phase, write its details into PRODUCT.md and ARCHITECTURE.md and get my approval.

## Phase 9: Resume
- [ ] 9.1 Privacy design: consent, file limits, safe parsing, removal of personal details before AI, deletion | Opus | design approved
- [ ] 9.2 Upload and rule-based checks | Sonnet | bad or oversized files rejected
- [ ] 9.3 Improvement tips and resume-based questions | Opus | no personal details reach the AI in tests

## Phase 10: Mock interviews
- [ ] 10.1 Role packs, HR and technical question banks | Sonnet | batches reviewed
- [ ] 10.2 Timed interview with follow-ups and report | Opus | full interview works on a phone
- [ ] 10.3 Company packs, only from sources with evidence and permission | Sonnet | every claim has a source

## Phase 11: Coding
- [ ] 11.1 Choose a sandbox, run as a separate service, check licence and cost | Opus | decision recorded
- [ ] 11.2 Isolation: time, memory, output and network limits | Opus | attack tests fail safely
- [ ] 11.3 Problems, test cases, editor, results | Sonnet | hidden tests never reach the browser

## Phase 12: Voice viva
- [ ] 12.1 Consent and provider choice for audio, including minors | Opus | decision recorded
- [ ] 12.2 Speech to text with editable transcript; typing still works | Sonnet | works on a phone, audio not kept

## Phase 13: Growth
- [ ] 13.1 Syllabus packs by university and semester | Sonnet | syllabus source recorded
- [ ] 13.2 Daily question and streaks, checked against child-data rules | Sonnet | time zones tested
- [ ] 13.3 Shareable progress card, opt-in, no personal data by default | Sonnet | nothing public without consent
- [ ] 13.4 Exam aspirant packs | Sonnet | batches reviewed
