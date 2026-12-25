# Decisions

## Made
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
