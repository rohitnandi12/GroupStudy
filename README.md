# GroupStudy

GroupStudy is a responsive study circle tracker for daily learning logs, group activity, timelines, streaks, personal progress, and participation rankings.

## Run locally

```bash
npm install
npm run dev
```

## Supabase setup

1. Create a Supabase project.
2. Run `supabase/migrations/20270101000000_groupstudy.sql` in the SQL editor.
3. Copy `.env.example` to `.env.local` and set the project URL and publishable/anon key.
4. Configure Auth email confirmation and redirect URLs for localhost and the deployed site.

The migration enables RLS and enforces one log per member, group, subject, and study date. Inserts receive today's date in the group's timezone on the database. Existing logs can be edited while retaining their original date. Group creation and invitation joins are exposed as database functions.

## Hosting

Deploy this Vite app to Cloudflare Pages with build command `npm run build` and output directory `dist`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Pages environment. Never put a service role key in frontend configuration.

## Current app state

The screens use local sample data so the interface can be explored immediately. Connect Supabase Auth and the Supabase client to replace the local data actions with the secured database functions and queries. The SQL schema is ready for that integration.
