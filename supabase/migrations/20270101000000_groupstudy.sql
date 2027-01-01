create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 80),
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  timezone text not null default 'Asia/Kolkata',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true
);
insert into public.subjects(name) values ('DSA'), ('System Design'), ('AI Engineering') on conflict (name) do nothing;

create table if not exists public.study_logs (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id),
  study_date date not null,
  update_text text not null check (length(trim(update_text)) between 1 and 200 and update_text !~ E'[\\n\\r]'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, user_id, subject_id, study_date)
);
create index if not exists study_logs_group_date_idx on public.study_logs(group_id, study_date desc);
create index if not exists study_logs_user_date_idx on public.study_logs(user_id, study_date desc);
create index if not exists study_logs_group_subject_date_idx on public.study_logs(group_id, subject_id, study_date desc);

create or replace function public.is_group_member(target_group uuid, target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.group_members where group_id = target_group and user_id = target_user) $$;

create or replace function public.is_group_admin(target_group uuid, target_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.group_members where group_id = target_group and user_id = target_user and role = 'admin') $$;

create or replace function public.set_study_log_dates()
returns trigger language plpgsql security definer set search_path = public
as $$
declare group_timezone text;
begin
  if tg_op = 'INSERT' then
    select timezone into group_timezone from public.study_groups where id = new.group_id;
    if group_timezone is null then raise exception 'Group not found'; end if;
    new.study_date := (now() at time zone group_timezone)::date;
    new.created_at := now();
  else
    if new.group_id <> old.group_id or new.user_id <> old.user_id or new.subject_id <> old.subject_id or new.study_date <> old.study_date then
      raise exception 'A saved log cannot change its group, author, subject, or study date';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists study_logs_set_dates on public.study_logs;
create trigger study_logs_set_dates before insert or update on public.study_logs for each row execute function public.set_study_log_dates();

create or replace function public.create_group(group_name text, group_timezone text default 'Asia/Kolkata')
returns uuid language plpgsql security definer set search_path = public
as $$
declare new_group uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  insert into public.profiles(id, display_name) values (auth.uid(), coalesce(nullif(trim(group_name), ''), 'New learner')) on conflict (id) do nothing;
  insert into public.study_groups(name, timezone, created_by) values (trim(group_name), group_timezone, auth.uid()) returning id into new_group;
  insert into public.group_members(group_id, user_id, role) values (new_group, auth.uid(), 'admin');
  return new_group;
end $$;

create or replace function public.join_group(code text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare target uuid;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  select id into target from public.study_groups where invite_code = upper(trim(code));
  if target is null then raise exception 'Invitation code not found'; end if;
  insert into public.group_members(group_id, user_id) values (target, auth.uid()) on conflict (group_id, user_id) do nothing;
  return target;
end $$;

alter table public.profiles enable row level security;
alter table public.study_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.subjects enable row level security;
alter table public.study_logs enable row level security;

create policy "Profiles visible to self and group peers" on public.profiles for select using (id = auth.uid() or exists (
  select 1 from public.group_members mine join public.group_members theirs on mine.group_id = theirs.group_id where mine.user_id = auth.uid() and theirs.user_id = profiles.id
));
create policy "Users create own profile" on public.profiles for insert with check (id = auth.uid());
create policy "Users update own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy "Members read groups" on public.study_groups for select using (public.is_group_member(id));
create policy "Creator creates group" on public.study_groups for insert with check (created_by = auth.uid());
create policy "Admins update groups" on public.study_groups for update using (public.is_group_admin(id)) with check (public.is_group_admin(id));
create policy "Admins delete groups" on public.study_groups for delete using (public.is_group_admin(id));

create policy "Members read memberships" on public.group_members for select using (public.is_group_member(group_id));
create policy "Users leave group" on public.group_members for delete using (user_id = auth.uid() or public.is_group_admin(group_id));
create policy "Admins manage memberships" on public.group_members for all using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));
create policy "Subjects readable to authenticated users" on public.subjects for select using (auth.uid() is not null and is_active);

create policy "Members read group logs" on public.study_logs for select using (public.is_group_member(group_id));
create policy "Members create own logs for today" on public.study_logs for insert with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy "Authors update own logs" on public.study_logs for update using (user_id = auth.uid() and public.is_group_member(group_id)) with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy "Authors delete own logs" on public.study_logs for delete using (user_id = auth.uid() and public.is_group_member(group_id));

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.study_groups, public.group_members, public.study_logs to authenticated;
grant select on public.subjects to authenticated;
grant execute on function public.create_group(text, text), public.join_group(text) to authenticated;

