-- =============================================================================
-- PPC Hourly Production Management System - Supabase PostgreSQL Schema
-- Supports full-year production tracking across Lines 1-14 with strict RLS
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. User Profiles (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  role text not null check (role in ('admin', 'writer')),
  assigned_line smallint check (
    (role = 'admin' and assigned_line is null) or
    (role = 'writer' and assigned_line between 1 and 14)
  ),
  display_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Employee Master (Unique Card No. across all 14 lines)
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  line_no smallint not null check (line_no between 1 and 14),
  card_no text not null unique,
  name text not null,
  doj text default '',
  grade text default '',
  section text default '',
  optn_code text default '',
  machine text default '',
  operation text default '',
  sam numeric(6, 2) not null default 0 check (sam >= 0),
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_employees_line_card on public.employees (line_no, card_no);

-- 3. Daily Shift Metadata (Per Date + Line)
create table if not exists public.shift_meta (
  id uuid primary key default gen_random_uuid(),
  prod_date date not null,
  line_no smallint not null check (line_no between 1 and 14),
  supervisor text default '',
  working_minutes integer not null default 540 check (working_minutes between 60 and 900),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (prod_date, line_no)
);

create index if not exists idx_shift_meta_date_line on public.shift_meta (prod_date, line_no);

-- 4. Hourly Production Entries (Whole-Year Retention for All 14 Lines)
create table if not exists public.production_entries (
  id uuid primary key default gen_random_uuid(),
  prod_date date not null,
  line_no smallint not null check (line_no between 1 and 14),
  card_no text not null references public.employees(card_no) on update cascade on delete restrict,
  section text default '',
  optn_code text default '',
  machine text default '',
  operation text default '',
  sam numeric(6, 2) not null default 0 check (sam >= 0),
  target numeric(8, 1) not null default 0 check (target >= 0),
  custom_target boolean not null default false,
  working_hours numeric(4, 2) not null default 9.00 check (working_hours >= 0 and working_hours <= 24),
  custom_hours boolean not null default false,
  h1 numeric(8, 2) not null default 0 check (h1 >= 0),
  h2 numeric(8, 2) not null default 0 check (h2 >= 0),
  h3 numeric(8, 2) not null default 0 check (h3 >= 0),
  h4 numeric(8, 2) not null default 0 check (h4 >= 0),
  h5 numeric(8, 2) not null default 0 check (h5 >= 0),
  h6 numeric(8, 2) not null default 0 check (h6 >= 0),
  h7 numeric(8, 2) not null default 0 check (h7 >= 0),
  h8 numeric(8, 2) not null default 0 check (h8 >= 0),
  h9 numeric(8, 2) not null default 0 check (h9 >= 0),
  total_prod numeric(10, 2) generated always as (h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8 + h9) stored,
  sam_produced numeric(12, 2) generated always as ((h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8 + h9) * sam) stored,
  sing text default '',
  remarks text default '',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  unique (prod_date, line_no, card_no)
);

-- Performance indexes for full-year queries (365 days x 14 lines)
create index if not exists idx_prod_date_line on public.production_entries (prod_date, line_no);
create index if not exists idx_prod_year_line on public.production_entries (extract(year from prod_date), line_no);
create index if not exists idx_prod_card on public.production_entries (card_no);

-- 5. Security & Activity Audit Logs
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  actor_username text not null,
  action text not null,
  target_scope text default '',
  details jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_created_at on public.audit_logs (created_at desc);

-- =============================================================================
-- Helper Functions for Row-Level Security (RLS)
-- =============================================================================

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.get_my_line()
returns smallint
language sql
stable
security definer
set search_path = public
as $$
  select assigned_line from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active = true);
$$;

-- =============================================================================
-- Enable Row-Level Security on ALL Tables
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.shift_meta enable row level security;
alter table public.production_entries enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles policies
create policy "Users can view own profile; Admin views all"
  on public.profiles for select
  using (auth.uid() = id or public.get_my_role() = 'admin');

create policy "Only Admin can update profiles"
  on public.profiles for update
  using (public.get_my_role() = 'admin')
  with check (public.get_my_role() = 'admin');

-- Employees policies
create policy "Admin reads all employees; Writer reads own line"
  on public.employees for select
  using (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

create policy "Admin inserts any line; Writer inserts own line only"
  on public.employees for insert
  with check (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

create policy "Admin updates any line; Writer updates own line only"
  on public.employees for update
  using (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  )
  with check (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

create policy "Only Admin can delete employees"
  on public.employees for delete
  using (public.get_my_role() = 'admin');

-- Shift Meta policies
create policy "Admin reads all shift_meta; Writer reads own line"
  on public.shift_meta for select
  using (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

create policy "Admin writes all shift_meta; Writer writes own line"
  on public.shift_meta for insert
  with check (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

create policy "Admin updates all shift_meta; Writer updates own line"
  on public.shift_meta for update
  using (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  )
  with check (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

-- Production Entries policies
create policy "Admin reads all production; Writer reads own line"
  on public.production_entries for select
  using (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

create policy "Admin inserts all production; Writer inserts own line"
  on public.production_entries for insert
  with check (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

create policy "Admin updates all production; Writer updates own line"
  on public.production_entries for update
  using (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  )
  with check (
    public.is_active_user() and (
      public.get_my_role() = 'admin' or line_no = public.get_my_line()
    )
  );

create policy "Only Admin can delete production entries"
  on public.production_entries for delete
  using (public.get_my_role() = 'admin');

-- Audit Logs policies
create policy "Only Admin can view audit logs"
  on public.audit_logs for select
  using (public.get_my_role() = 'admin');

create policy "Authenticated active users can insert own audit logs"
  on public.audit_logs for insert
  with check (public.is_active_user() and actor_id = auth.uid());

-- =============================================================================
-- Admin Yearly Summary RPC (Fast 12-Month x 14-Line Aggregation)
-- =============================================================================

create or replace function public.get_yearly_summary(p_year integer)
returns table (
  month_num integer,
  line_no smallint,
  working_days bigint,
  total_operators bigint,
  total_production numeric,
  total_sam_produced numeric,
  avg_efficiency numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    extract(month from p.prod_date)::integer as month_num,
    p.line_no,
    count(distinct p.prod_date) as working_days,
    count(*) as total_operators,
    coalesce(sum(p.total_prod), 0) as total_production,
    coalesce(sum(p.sam_produced), 0) as total_sam_produced,
    case
      when coalesce(sum(p.working_hours * 60), 0) > 0
      then round((sum(p.sam_produced) / sum(p.working_hours * 60)) * 100, 1)
      else 0
    end as avg_efficiency
  from public.production_entries p
  where extract(year from p.prod_date) = p_year
    and (
      public.get_my_role() = 'admin'
      or p.line_no = public.get_my_line()
    )
  group by extract(month from p.prod_date), p.line_no
  order by month_num, p.line_no;
$$;
