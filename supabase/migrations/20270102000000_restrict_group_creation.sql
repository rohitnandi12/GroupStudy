create table if not exists public.group_creator_allowlist (
  email text primary key check (email = lower(trim(email))),
  added_at timestamptz not null default now()
);
alter table public.group_creator_allowlist enable row level security;
revoke all on table public.group_creator_allowlist from anon, authenticated;

-- Group creation must go through the allowlist-checking RPC, not a direct table insert.
drop policy if exists "Creator creates group" on public.study_groups;
revoke insert on table public.study_groups from anon, authenticated;

create or replace function public.can_create_group()
returns boolean language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.group_creator_allowlist
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

create or replace function public.create_group(group_name text, group_timezone text default 'Asia/Kolkata')
returns uuid language plpgsql security definer set search_path = public
as $$
declare new_group uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if not exists (
    select 1 from public.group_creator_allowlist
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  ) then raise exception 'Group creation is not enabled for this account'; end if;
  if length(trim(group_name)) not between 1 and 80 then raise exception 'Group name must be 1 to 80 characters'; end if;
  insert into public.profiles(id, display_name)
    values (auth.uid(), coalesce(nullif(trim(group_name), ''), 'New learner'))
    on conflict (id) do nothing;
  insert into public.study_groups(name, timezone, created_by)
    values (trim(group_name), group_timezone, auth.uid()) returning id into new_group;
  insert into public.group_members(group_id, user_id, role)
    values (new_group, auth.uid(), 'admin');
  return new_group;
end $$;

grant execute on function public.can_create_group(), public.create_group(text, text) to authenticated;
