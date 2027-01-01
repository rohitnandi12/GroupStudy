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
3. Configure Supabase Auth email confirmation and redirect URLs for localhost and the deployed site.

The migration enables RLS and enforces one log per member, group, subject, and study date. Inserts receive today's date in the group's timezone on the database. Existing logs can be edited while retaining their original date. Group creation and invitation joins use database functions.

## Hosting

Deploy this Vite app to Cloudflare Pages with build command `npm run build` and output directory `dist`. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the Cloudflare Pages production and preview environment settings, then redeploy after changing them. Never put a service role key in frontend configuration.

## Authentication and data

The app uses Supabase Auth for email/password registration and login, and Supabase tables for profiles, memberships, groups, subjects, and study logs. Signed-in users can create a group or join with an invitation code. Cloudflare Pages hosts the frontend; it does not provide in-app user registration. Cloudflare Access is a separate site access gate.
