-- A timed viva: it starts at a level, the level moves with the answers, and it ends when the time is used.
-- All of these are null for a session with a fixed number of questions.
alter table study_session
    add column start_level  int check (start_level between 1 and 5),
    add column level        int check (level between 1 and 5),
    add column minutes      int check (minutes in (5, 10, 20)),
    -- Good answers in a row are positive, poor ones negative.
    add column streak       int      not null default 0,
    add column seconds_used int      not null default 0,
    -- When the clock was last read. Time away from the call is not counted.
    add column last_seen_at timestamptz,
    -- Where the next question comes from.
    add column subject_id   bigint references subject,
    add column topic_id     bigint references topic,
    add column pile         boolean not null default false,
    add constraint timed_is_complete check (
        (minutes is null) = (level is null) and (minutes is null) = (start_level is null));

-- Questions a student kept for later. With the missed ones in review_schedule they make the revision pile.
create table saved_question (
    user_id      bigint      not null references app_user on delete cascade,
    question_id  bigint      not null references question on delete cascade,
    created_at   timestamptz not null,
    primary key (user_id, question_id)
);
create index on saved_question (question_id);
