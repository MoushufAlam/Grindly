# Grindly

A practice and viva app for college students and job seekers. "Practise your viva tonight."

## Run it locally
Needs JDK 21+, Maven, Node.js LTS and Docker.

1. Copy `.env.example` to `.env` and set `POSTGRES_PASSWORD`.
2. `docker compose up -d` (PostgreSQL on port 5433)
3. Backend, from `backend/`: `mvn spring-boot:run "-Dspring-boot.run.profiles=dev"`
4. Frontend, from `frontend/`: `npm install` then `npm run dev`
5. Optional, the examiner's natural voice, from `voice/`: `npm install` then `npm start` (downloads about 330 MB once)
5. Open http://localhost:5173

In the dev profile, emailed links are printed in the backend log and **draft questions are visible**.
API description: http://localhost:8080/v3/api-docs (dev only).

## Test
- Backend: `mvn test` in `backend/` (Docker must be running)
- Frontend: `npm test` and `npm run build` in `frontend/`
- Browser: start the backend with `LOG_FILE=target/dev.log`, then `npm run e2e` in `frontend/`

## Questions
`content/<subject>/*.json`, format in `content/question.schema.json`. They are imported when the backend starts.
Only `"status": "approved"` questions are visible outside the dev profile.

## Documents
| File | What it holds |
|---|---|
| docs/PLAN.md, PROGRESS.md | Steps and work log |
| docs/PRODUCT.md, ARCHITECTURE.md | What and how |
| docs/SCHEMA.md, SCREENS.md | Data model and screens |
| docs/DECISIONS.md | Choices and open questions |
| docs/OPERATIONS.md | Deploy, backup, runbook, launch checklist |
| docs/SECURITY_REVIEW.md | Findings and accepted risks |
| docs/SOURCES.md | Licences |
