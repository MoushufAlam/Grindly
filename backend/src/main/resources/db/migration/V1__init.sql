create table app_user (
    id              bigint generated always as identity primary key,
    email           varchar(254) not null unique,
    password_hash   varchar(100) not null,
    role            varchar(10)  not null default 'USER' check (role in ('USER','ADMIN')),
    email_verified  boolean      not null default false,
    -- the day the user turns 18; null means they were already an adult at sign-up
    adult_on        date,
    consent_status  varchar(12)  not null default 'NOT_NEEDED' check (consent_status in ('NOT_NEEDED','PENDING','GRANTED')),
    created_at      timestamptz  not null,
    last_active_at  timestamptz  not null
);

create table guardian_consent (
    id              bigint generated always as identity primary key,
    user_id         bigint       not null unique references app_user on delete cascade,
    guardian_email  varchar(254) not null,
    token_hash      varchar(64)  not null unique,
    expires_at      timestamptz  not null,
    approved_at     timestamptz
);

create table password_token (
    id          bigint generated always as identity primary key,
    user_id     bigint      not null references app_user on delete cascade,
    purpose     varchar(10) not null check (purpose in ('VERIFY','RESET')),
    token_hash  varchar(64) not null unique,
    expires_at  timestamptz not null,
    used_at     timestamptz
);
create index on password_token (user_id);

create table refresh_token (
    id          bigint generated always as identity primary key,
    user_id     bigint      not null references app_user on delete cascade,
    family      uuid        not null,
    token_hash  varchar(64) not null unique,
    expires_at  timestamptz not null,
    used_at     timestamptz
);
create index on refresh_token (user_id);
create index on refresh_token (family);

create table subject (
    id    bigint generated always as identity primary key,
    name  varchar(60) not null unique
);

create table topic (
    id          bigint generated always as identity primary key,
    subject_id  bigint       not null references subject on delete cascade,
    name        varchar(100) not null,
    unique (subject_id, name)
);

create table question (
    id            bigint generated always as identity primary key,
    external_id   varchar(60)   not null unique,
    topic_id      bigint        not null references topic,
    difficulty    varchar(6)    not null check (difficulty in ('EASY','MEDIUM','HARD')),
    important     boolean       not null default false,
    text          varchar(1000) not null,
    model_answer  varchar(4000) not null,
    source        varchar(200)  not null,
    status        varchar(8)    not null check (status in ('DRAFT','APPROVED')),
    hidden        boolean       not null default false
);
create index on question (topic_id, difficulty);

create table key_point (
    id           bigint generated always as identity primary key,
    question_id  bigint       not null references question on delete cascade,
    code         varchar(10)  not null,
    text         varchar(500) not null,
    position     int          not null,
    unique (question_id, code)
);

create table follow_up (
    id            bigint generated always as identity primary key,
    question_id   bigint        not null references question on delete cascade,
    -- null means a "go deeper" question, asked when every point was covered
    key_point_id  bigint        references key_point on delete cascade,
    text          varchar(1000) not null,
    answer        varchar(4000) not null,
    position      int           not null,
    unique (question_id, position)
);
create index on follow_up (key_point_id);

create table study_session (
    id            bigint generated always as identity primary key,
    user_id       bigint      not null references app_user on delete cascade,
    mode          varchar(8)  not null check (mode in ('PRACTICE','VIVA','CRAM','REVISION')),
    title         varchar(200) not null,
    created_at    timestamptz not null,
    completed_at  timestamptz
);
create index on study_session (user_id, created_at);

create table session_item (
    id            bigint generated always as identity primary key,
    session_id    bigint not null references study_session on delete cascade,
    question_id   bigint not null references question on delete cascade,
    follow_up_id  bigint references follow_up on delete cascade,
    position      int    not null,
    unique (session_id, position)
);
create index on session_item (question_id);
create index on session_item (follow_up_id);

create table attempt (
    id           bigint generated always as identity primary key,
    item_id      bigint        not null unique references session_item on delete cascade,
    user_id      bigint        not null references app_user on delete cascade,
    question_id  bigint        not null references question on delete cascade,
    answer       varchar(2000) not null,
    evaluator    varchar(8)    not null,
    tip          varchar(300),
    rating       varchar(6)    check (rating in ('KNEW','PARTLY','DIDNT')),
    created_at   timestamptz   not null
);
create index on attempt (user_id, created_at);
create index on attempt (question_id);

create table attempt_point (
    attempt_id    bigint  not null references attempt on delete cascade,
    key_point_id  bigint  not null references key_point on delete cascade,
    covered       boolean not null,
    primary key (attempt_id, key_point_id)
);
create index on attempt_point (key_point_id);

create table review_schedule (
    id           bigint generated always as identity primary key,
    user_id      bigint      not null references app_user on delete cascade,
    question_id  bigint      not null references question on delete cascade,
    stage        int         not null,
    due_at       timestamptz not null,
    unique (user_id, question_id)
);
create index on review_schedule (user_id, due_at);
create index on review_schedule (question_id);

create table report (
    id           bigint generated always as identity primary key,
    user_id      bigint        not null references app_user on delete cascade,
    question_id  bigint        not null references question on delete cascade,
    reason       varchar(16)   not null check (reason in ('WRONG_QUESTION','WRONG_ANSWER','UNFAIR_MARKING','OTHER')),
    details      varchar(1000),
    created_at   timestamptz   not null,
    resolved_at  timestamptz
);
create index on report (user_id);
create index on report (question_id);

create table ai_usage (
    user_id  bigint not null references app_user on delete cascade,
    day      date   not null,
    calls    int    not null,
    primary key (user_id, day)
);

-- keyed by a hash of question, key points and normalised answer; holds no answer text and no user id
create table ai_cache (
    cache_key    varchar(64)  primary key,
    covered_ids  varchar(200) not null,
    tip          varchar(300),
    created_at   timestamptz  not null
);
