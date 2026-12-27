-- Spoken questions, so each one is only generated once. Never holds anything a student said.
create table voice_clip (
    clip_key   varchar(64) primary key,
    audio      bytea       not null,
    created_at timestamptz not null
);
