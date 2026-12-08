# PPC Hourly Production Management System (Vercel + Supabase)

Production-ready Next.js App Router + Supabase PostgreSQL application for garment manufacturing **Lines 1–14**, featuring full-year data retention, Row-Level Security (RLS), audit logging, and Admin full-year CSV export.

## 1. Supabase Setup
1. Create a new project in [Supabase](https://supabase.com).
2. Open **SQL Editor** and run `supabase/schema.sql` (creates `profiles`, `employees`, `shift_meta`, `production_entries`, `audit_logs`, full-year indexes, RLS policies, and `get_yearly_summary` RPC).
3. In **Authentication → Users**, create `admin@factory.local` and `line1@factory.local` through `line14@factory.local`, then insert their corresponding rows into `public.profiles` (`role = 'admin'` or `role = 'writer'`, `assigned_line = 1..14`).
4. Optionally run `supabase/seed_full_year.sql` to populate sample operators for all 14 lines.

## 2. Vercel Deployment
1. Push this folder to GitHub and import it in [Vercel](https://vercel.com).
2. Add the following Environment Variables in **Vercel → Project Settings → Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (Server-only; used by `/api/admin/users`)
3. Deploy. `vercel.json` automatically applies strict HTTP security headers (`HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`).

## 3. Render Deployment
1. In Render, choose **New → Blueprint** and connect this repository. Render reads the root `render.yaml` and creates the Node.js web service.
2. In the Render service's **Environment** settings, set:
   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon/public key
   - `SUPABASE_SERVICE_ROLE_KEY` — Supabase service-role key (**secret; never expose it with a `NEXT_PUBLIC_` prefix**)
3. Save the variables and deploy. The Blueprint uses `npm install`, `npm run build`, and `npm run start`.
4. Confirm the Supabase schema and user profiles are already configured before testing login.

**Important:** The app cannot complete login or database operations until the three Supabase environment variables point to the correct Supabase project. Keep the service-role key private.

## 4. Security Architecture
- **PostgreSQL Row-Level Security (RLS):** Line Writers can only read/write `employees`, `shift_meta`, and `production_entries` for their own `assigned_line`.
- **Server-Side Admin API:** User creation/password resets and full-year CSV exports are authenticated via Supabase SSR cookies and verified against `profiles.role = 'admin'`.
- **CSV Formula Injection Protection:** Exported cells starting with `=`, `+`, `-`, or `@` are neutralized.
- **Audit Logging:** Every login, save, password reset, and yearly CSV export is recorded in `audit_logs`.
