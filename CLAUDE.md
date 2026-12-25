# Rules for Claude Code

Read at the start of every session: docs/PROGRESS.md, then the current step in docs/PLAN.md. Read other docs when the step needs them. Read docs/DESIGN.md before any screen and docs/OPERATIONS.md before deployment.

## Working method
1. One step from PLAN.md at a time. Never start the next one on your own.
2. Before a step, state: the step, what you will change, the recommended model and the command (e.g. `/model opus`). Then stop until I reply "go".
3. A step is done only when its "Done when" check passes. Run it and show the result. Never say something works if you did not run it.
4. After a step: update PROGRESS.md, tick PLAN.md, commit with a clear message. Do not push unless I ask.
5. If the plan is wrong or unclear, say so and ask. Record the answer in DECISIONS.md.
6. New ideas go to the "Later" list in PRODUCT.md, not into the current step.

## Model switching
- Opus: design, database schema, security, authentication, a bug still unfixed after two attempts.
- Sonnet: normal features and tests.
- Haiku: renames, formatting, small text edits.
- If the difficulty changes mid-step, stop and tell me to switch.

## Code rules
- Backend: controller -> service -> repository. No business logic in controllers. Return DTOs, never JPA entities.
- Frontend: TypeScript strict mode, no `any`. All API calls go through one client module.
- Schema changes only through new Flyway migrations. Never edit an applied one.
- Secrets come from environment variables. Commit `.env.example`, never `.env`.
- Every endpoint: input validation, authorization check, test.
- Never send a model answer or key points to the browser before the attempt is submitted.
- Treat user answers and resumes as untrusted text, including inside AI prompts.
- Before adding a dependency: check it is maintained and its licence allows our use, then add it to SOURCES.md.
- Use current stable versions. Check official docs instead of relying on memory.

## Using open-source references
- Before building a feature, look for a maintained open-source project that does something similar and learn from it.
- Check its LICENSE file first. MIT, Apache-2.0 and BSD code may be reused with the notice kept. GPL or AGPL: read for ideas only, copy nothing. No licence: copy nothing.
- Tell me what you borrowed and record it in docs/SOURCES.md.

## AI safety
- The app is used by minors. AI prompts ask only for study feedback, and replies are validated before display.
- Send the AI no names, emails or other personal details.

## Teaching
After each step explain in under 10 lines what was built and how it works, so I can debug it and explain it in interviews.
