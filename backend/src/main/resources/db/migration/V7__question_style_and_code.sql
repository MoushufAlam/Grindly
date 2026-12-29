-- What kind of question it is, and a snippet (SQL or similar) that is shown with it on screen.
alter table question
    add column style text not null default 'recall' check (style in ('recall', 'scenario', 'tricky', 'code')),
    add column code  text;
