-- A follow-up the AI examiner made up from what the student said, with the answer it expects.
alter table session_item add column asked_text varchar(300);
alter table session_item add column asked_answer varchar(500);
alter table session_item add constraint asked_is_complete check ((asked_text is null) = (asked_answer is null));
alter table ai_cache add column ask_text varchar(300);
alter table ai_cache add column ask_answer varchar(500);
