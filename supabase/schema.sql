-- RescueMission — Shared Public Reports & Complaints Schema (Supabase / PostgreSQL)
-- Protects private citizen details with Row Level Security (RLS).
-- Run this SQL inside your Supabase project's SQL Editor.

-- 1. Public help / incident reports (supports all 8 disaster types)
create table if not exists public.reports (
  id text primary key,
  zone_id text not null,
  disaster_type text not null default 'flood' check (
    disaster_type in (
      'flood',
      'earthquake',
      'cyclone',
      'landslide',
      'fire',
      'building_collapse',
      'heatwave',
      'industrial_accident'
    )
  ),
  title text not null,
  description text not null,
  landmark text not null default '',
  disaster_details jsonb not null default '{}'::jsonb,
  people_affected integer not null default 1 check (people_affected >= 1 and people_affected <= 5000),
  vulnerable_count integer not null default 0 check (vulnerable_count >= 0),
  needs text[] not null default '{}'::text[],
  immediate_life_threat boolean not null default false,
  status text not null default 'unverified' check (
    status in ('unverified', 'verified', 'duplicate', 'merged')
  ),
  notes text,
  -- Private contact fields: NEVER exposed via public views
  reporter_name text,
  reporter_phone text,
  is_anonymous boolean not null default true,
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Tracked complaints against authorities (anonymous allowed; no delete allowed)
create table if not exists public.complaints (
  id text primary key, -- e.g. CMP-2026-48291
  category text not null check (
    category in (
      'no_help',
      'delayed_response',
      'rude_behaviour',
      'unfair_distribution',
      'other'
    )
  ),
  zone_id text not null,
  location_text text not null,
  department text not null,
  description text not null,
  life_threatening boolean not null default false,
  -- Private contact fields: NEVER exposed publicly
  complainant_name text,
  complainant_phone text,
  is_anonymous boolean not null default true,
  status text not null default 'received' check (
    status in ('received', 'under_review', 'replied', 'closed')
  ),
  escalated_to_senior boolean not null default false,
  escalated_at timestamptz,
  close_reason text,
  closed_at timestamptz,
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Officer replies attached to complaints
create table if not exists public.complaint_replies (
  id uuid primary key default gen_random_uuid(),
  complaint_id text not null references public.complaints(id) on delete restrict,
  author text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- Enforce strict immutability: complaints cannot be deleted
revoke delete on public.complaints from anon, authenticated;
revoke delete on public.complaint_replies from anon, authenticated;

-- Enable Row Level Security (RLS) on every base table
alter table public.reports enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_replies enable row level security;

-- Anonymous citizens may SUBMIT reports & complaints, but CANNOT read raw PII rows
drop policy if exists "anon_insert_reports" on public.reports;
create policy "anon_insert_reports"
  on public.reports for insert
  to anon, authenticated
  with check (true);

drop policy if exists "anon_insert_complaints" on public.complaints;
create policy "anon_insert_complaints"
  on public.complaints for insert
  to anon, authenticated
  with check (true);

-- Closing a complaint requires a written reason (enforced at DB level too)
alter table public.complaints
  drop constraint if exists complaints_close_reason_required;
alter table public.complaints
  add constraint complaints_close_reason_required
  check (status <> 'closed' or (close_reason is not null and length(trim(close_reason)) > 0));

-- 4. Public NON-PII tracking views (zero names, zero phone numbers, zero private addresses)
create or replace view public.public_report_status as
  select
    id,
    zone_id,
    disaster_type,
    people_affected,
    immediate_life_threat,
    status,
    is_demo,
    created_at,
    updated_at
  from public.reports;

create or replace view public.public_complaint_status as
  select
    id,
    category,
    zone_id,
    department,
    life_threatening,
    status,
    escalated_to_senior,
    close_reason,
    is_demo,
    created_at,
    updated_at
  from public.complaints;

create or replace view public.public_complaint_replies as
  select
    id,
    complaint_id,
    author,
    message,
    created_at
  from public.complaint_replies;

grant select on public.public_report_status to anon, authenticated;
grant select on public.public_complaint_status to anon, authenticated;
grant select on public.public_complaint_replies to anon, authenticated;

-- Helpful lookup indexes
create index if not exists idx_reports_zone_created on public.reports (zone_id, created_at desc);
create index if not exists idx_complaints_status_created on public.complaints (status, created_at desc);
create index if not exists idx_replies_complaint on public.complaint_replies (complaint_id, created_at asc);
