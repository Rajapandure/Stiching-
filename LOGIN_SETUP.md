# Admin login repair

This app uses Supabase Auth for passwords and `public.profiles` for application roles.

## Required identity relationship

For the admin to enter the app, all of these must be true:

- The admin exists in **Supabase → Authentication → Users**.
- `public.profiles.id` is exactly the same UUID as that Auth user's `id`.
- `public.profiles.role = 'admin'`.
- `public.profiles.assigned_line` is `NULL`.
- `public.profiles.is_active = true`.
- The deployed app's `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` belong to that same Supabase project.

## Repair an existing admin profile

1. Open the Supabase project connected to the deployed app.
2. Open **SQL Editor**.
3. Open `supabase/repair_admin_profile.sql` from this repository.
4. Replace `REPLACE_WITH_YOUR_ADMIN_EMAIL` with the exact email of the existing Auth user in both places.
5. Replace `REPLACE_WITH_UNIQUE_ADMIN_USERNAME` with a username not used by another profile.
6. Run the SQL.
7. Check the verification query at the bottom. `auth_user_id` and `profile_id` must match; role must be `admin`; `assigned_line` must be null; `is_active` must be true.
8. Sign in with the existing Auth email and password.

The script uses an upsert on the Auth UUID. It does not create an Auth user, reset a password, or expose credentials.

## Deployment environment variables

Set these in the hosting provider's environment-variable settings, for the correct deployment environment:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

The server-side admin user-management API also requires:

- `SUPABASE_SERVICE_ROLE_KEY`

Keep the service-role key server-only. Never add it to a `NEXT_PUBLIC_*` variable, commit it to GitHub, or paste it into chat. After changing environment variables, trigger a fresh deployment.

## If login still fails

Check that the Auth user and profile belong to the same Supabase project as the app's environment variables. Do not disable Row Level Security or bypass the profile check to force login.
