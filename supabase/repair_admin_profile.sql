-- Repair the admin profile for an EXISTING Supabase Auth user.
-- 1) Replace the two placeholder values below.
-- 2) Run in Supabase SQL Editor for the SAME project used by this app.
-- 3) This does NOT create an Auth user or change any password.
--
-- IMPORTANT: The Auth user's UUID is used as profiles.id. Do not invent a UUID
-- and do not insert a second row for an existing id.

do $$
declare
  v_admin_email text := 'REPLACE_WITH_YOUR_ADMIN_EMAIL';
  v_admin_username text := 'REPLACE_WITH_UNIQUE_ADMIN_USERNAME';
  v_admin_name text := 'Administrator';
  v_user_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower(v_admin_email)
  limit 1;

  if v_user_id is null then
    raise exception 'No Supabase Auth user found for email %. Create/confirm the Auth user first.', v_admin_email;
  end if;

  insert into public.profiles
    (id, username, role, assigned_line, display_name, is_active, updated_at)
  values
    (v_user_id, v_admin_username, 'admin', null, v_admin_name, true, now())
  on conflict (id) do update set
    username = excluded.username,
    role = 'admin',
    assigned_line = null,
    display_name = excluded.display_name,
    is_active = true,
    updated_at = now();

  raise notice 'Admin profile repaired for Auth user %', v_user_id;
end $$;

-- Verify that the Auth UUID and profile UUID match:
select
  u.id as auth_user_id,
  u.email,
  p.id as profile_id,
  p.username,
  p.role,
  p.assigned_line,
  p.is_active
from auth.users u
left join public.profiles p on p.id = u.id
where lower(u.email) = lower('REPLACE_WITH_YOUR_ADMIN_EMAIL');
