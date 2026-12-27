-- A quick try asks exactly the number of questions requested, with no follow-ups.
alter table study_session add column quick boolean not null default false;
