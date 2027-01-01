# GroupStudy

GroupStudy is a responsive study circle tracker for daily learning logs, group activity, timelines, streaks, personal progress, and participation rankings.

## Run locally

```bash
npm install
npm run dev
```

## Supabase setup

1. Apply `supabase/migrations/20270101000000_groupstudy.sql` to the linked Supabase project with `supabase db push --remote`.
2. Copy `.env.example` to `.env.local` and add the Supabase project URL and publishable key.
3. In Supabase Auth email provider settings, turn off **Confirm email** for immediate signup and login. Add localhost and deployed URLs to the allowed redirect URLs.

The migration enables RLS and enforces one log per member, group, subject, and study date. Inserts receive today's date in the group's timezone on the database. Existing logs can be edited while retaining their original date. Group creation and invitation joins use database functions.

## Hosting

Deploy this Vite app to Cloudflare Pages with build command `npm run build` and output directory `dist`. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the Cloudflare Pages production and preview environment settings, then redeploy after changing them. Never put a service role key in frontend configuration.

## Authentication and data

The app uses Supabase Auth for email/password registration and login, and Supabase tables for profiles, memberships, groups, subjects, and study logs. With **Confirm email** off, a successful registration creates an authenticated session and opens the app immediately. Signed-in users can join with an invitation code. Group creation is restricted by the `VITE_GROUP_CREATOR_EMAILS` comma-separated frontend setting and the private `group_creator_allowlist` database table. Add the same lowercase email addresses to both configurations. To update the database list, use the Supabase SQL Editor after applying migrations:

```sql
insert into public.group_creator_allowlist (email)
values ('owner@example.com')
on conflict (email) do nothing;
```

Remove an address with `delete from public.group_creator_allowlist where email = 'owner@example.com';`. The table has no client access; group creation must pass the database allowlist check. Set `VITE_GROUP_CREATOR_EMAILS` locally in `.env.local` and in Cloudflare Pages environment variables. Cloudflare Pages hosts the frontend; it does not provide in-app user registration. Cloudflare Access is a separate site access gate.
