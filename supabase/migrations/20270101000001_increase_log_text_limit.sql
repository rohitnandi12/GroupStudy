alter table public.study_logs
  drop constraint if exists study_logs_update_text_check;

alter table public.study_logs
  add constraint study_logs_update_text_check
  check (length(trim(update_text)) between 1 and 1000 and update_text !~ E'[\\n\\r]');
