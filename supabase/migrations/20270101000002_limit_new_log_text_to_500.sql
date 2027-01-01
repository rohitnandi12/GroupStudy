-- Preserve existing updates that were saved with the previous 1,000 character limit.
-- New updates and changed text must be 500 characters or fewer.
create or replace function public.set_study_log_dates()
returns trigger language plpgsql security definer set search_path = public
as $$
declare group_timezone text;
begin
  if tg_op = 'INSERT' then
    if length(trim(new.update_text)) not between 1 and 500 or new.update_text ~ E'[\\n\\r]' then
      raise exception 'Study updates must be 1 to 500 characters on one line';
    end if;
    select timezone into group_timezone from public.study_groups where id = new.group_id;
    if group_timezone is null then raise exception 'Group not found'; end if;
    new.study_date := (now() at time zone group_timezone)::date;
    new.created_at := now();
  else
    if new.update_text is distinct from old.update_text and (length(trim(new.update_text)) not between 1 and 500 or new.update_text ~ E'[\\n\\r]') then
      raise exception 'Changed study updates must be 1 to 500 characters on one line';
    end if;
    if new.group_id <> old.group_id or new.user_id <> old.user_id or new.subject_id <> old.subject_id or new.study_date <> old.study_date then
      raise exception 'A saved log cannot change its group, author, subject, or study date';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
