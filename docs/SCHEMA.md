# Data model (awaiting your review, step 1.1)

Defined in backend/src/main/resources/db/migration/V1__init.sql.

    app_user 1--0..1 guardian_consent
    app_user 1--* password_token      (email verification and reset links)
    app_user 1--* refresh_token
    app_user 1--* study_session 1--* session_item 1--0..1 attempt 1--* attempt_point
    app_user 1--* review_schedule *--1 question
    app_user 1--* saved_question  *--1 question
    app_user 1--* report          *--1 question
    app_user 1--* ai_usage
    subject  1--* topic 1--* question 1--* key_point
    question 1--* follow_up 0..1--1 key_point   (no key point = "go deeper")
    ai_cache  (standalone, hashed key, no answer text, no user)
    voice_clip  (standalone, spoken questions, no user)

- Deleting a user cascades to everything they own. That is how account deletion works.
- Tokens are stored only as SHA-256 hashes; passwords as BCrypt.
- `adult_on` (day the user turns 18) is stored only for under-18s. No name or full birth date record for adults.
- `study_session.level, minutes, seconds_used` and the fields beside them: only filled for a timed viva (V6).
- `session_item.asked_text/asked_answer`: a follow-up written by the AI from the student's answer.
- Added beyond the ARCHITECTURE.md list: refresh_token, session_item, ai_usage, ai_cache, voice_clip.
- `user` and `session` are named app_user and study_session because the short names are reserved words.
