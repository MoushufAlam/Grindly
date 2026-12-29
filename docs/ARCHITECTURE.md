# Architecture

## Stack
| Part | Choice |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Java 21+, Spring Boot 4.2.x, Maven |
| Data | PostgreSQL, Flyway, Spring Data JPA |
| Tests | JUnit, Testcontainers, Vitest, one Playwright happy path |
| Local run | Docker Compose for PostgreSQL |

## Layout
    backend/   feature packages: auth, content, practice, viva, revision, ai, admin
    frontend/  src/features/<same names>, src/api, src/shared
    content/   question JSON files

## Structure
- REST under /api/v1, documented with OpenAPI.
- Theme through CSS variables.
- No hard-coded domain or URL.

## Data
user, guardian_consent, password_token, subject, topic, question, key_point, follow_up, session, attempt, attempt_point, review_schedule, report

## API outline
- POST /auth/register, /auth/login, /auth/refresh, /auth/logout; DELETE /me; email verification and password reset
- GET /subjects, /subjects/{id}/topics
- POST /sessions (mode: practice, viva, cram, revision); GET /sessions/{id}/next; POST /sessions/{id}/join (starts the clock)
- GET /revision; DELETE /revision/{questionId}; PUT and DELETE /revision/{questionId}/saved
- POST /sessions/{id}/attempts (returns feedback); PATCH /attempts/{id}/self-rating
- GET /progress; POST /reports
- /admin/** for the ADMIN role only

## Viva logic (no AI needed)
Each follow-up is linked to a key point. If the student missed that point, ask its follow-up. If all points were covered, ask a deeper one. At most 2 follow-ups per question.

## AI
- Interface `AnswerEvaluator`, with implementations: `self` (no AI, default), `mock` (tests), then one real provider chosen by config.
- Input: question, key points with ids, student answer. Output: JSON listing covered point ids plus one short tip.
- Java validates the JSON and computes the score. The model never decides the score.
- Timeout, one retry, per-user daily limit, max answer length. On any failure or rate limit (HTTP 429), fall back to self-rating.
- Cache by (question, normalised answer). Log token use, never answer text.

## Security
BCrypt passwords. Short-lived access token in an HttpOnly, Secure, SameSite cookie, rotating refresh token stored hashed, CSRF protection on. Rate limits on login and AI calls. A user can read only their own attempts. Actuator not public.

## Speed
Index foreign keys, (topic_id, difficulty) and (user_id, due_at). Paginate. Watch for N+1 queries. Cache only after measuring. REST only; pgvector only if search by meaning is needed.
