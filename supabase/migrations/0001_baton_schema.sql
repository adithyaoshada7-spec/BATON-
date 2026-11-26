-- ============================================================================
-- BATON — Faith & Hope Client Content Approval & Deployment System
-- Production PostgreSQL Schema, Storage Buckets, Triggers & Row-Level Security
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.approval_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.plan_stage as enum (
    'brief',
    'strategy',
    'titles_captions',
    'promotion_check',
    'client_greenlight',
    'greenlit'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.piece_stage as enum (
    'produce',
    'creative_review',
    'am_review',
    'client_approval',
    'posting',
    'posted'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.content_format as enum (
    'static',
    'carousel',
    'animation',
    'video_edit',
    'shoot'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.billing_model as enum ('retainer', 'itemized', 'hybrid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.invoice_status as enum ('issued', 'partially_paid', 'paid', 'overdue', 'void');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. AGENCY SETTINGS
-- ----------------------------------------------------------------------------
create table if not exists public.agency_settings (
  id uuid primary key default gen_random_uuid(),
  agency_name text not null default 'Faith & Hope',
  tagline text not null default 'IMAGINATION + CREATIVITY = INNOVATION',
  address text not null default 'Colombo, Sri Lanka',
  email text not null default 'accounts@faithandhope.lk',
  phone text not null default '+94 11 234 5678',
  tax_reg_no text not null default 'VAT-FH-2026-0091',
  bank_name text not null default 'Commercial Bank of Ceylon PLC',
  bank_account_name text not null default 'Faith & Hope (Pvt) Ltd',
  bank_account_number text not null default '1000482910',
  bank_branch text not null default 'Colombo 03',
  default_currency text not null default 'LKR',
  default_vat_percent numeric(5,2) not null default 18.00,
  default_sscl_percent numeric(5,2) not null default 2.50,
  sla_warning_threshold_percent integer not null default 70,
  working_hours_only boolean not null default true,
  workday_start_hour integer not null default 9,
  workday_end_hour integer not null default 18,
  working_days integer[] not null default '{1,2,3,4,5,6}',
  stage_sla_hours jsonb not null default '{
    "produce": 48,
    "creative_review": 16,
    "am_review": 12,
    "client_approval": 36,
    "posting": 12
  }'::jsonb,
  onboarding_video_url text not null default 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  reminder_webhook_url text not null default '/.netlify/functions/send-reminder',
  email_alerts_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. PROFILES & CLIENTS
-- ----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text not null default '',
  primary_contact_name text not null default '',
  primary_contact_email text not null default '',
  primary_contact_phone text not null default '',
  account_manager_id uuid,
  brand_summary text not null default '',
  tone_of_voice text not null default '',
  target_audience text not null default '',
  brand_colors text[] not null default '{}',
  platforms text[] not null default '{}',
  billing_model public.billing_model not null default 'hybrid',
  currency text not null default 'LKR',
  monthly_retainer numeric(14,2) not null default 0,
  apply_vat boolean not null default false,
  apply_sscl boolean not null default false,
  itemized_rates jsonb not null default '{
    "static": 12500,
    "carousel": 18500,
    "animation": 28000,
    "video_edit": 24000,
    "shoot": 55000
  }'::jsonb,
  payment_terms_days integer not null default 14,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  job_title text not null default '',
  roles text[] not null default '{planner_writer}',
  approval_status public.approval_status not null default 'pending',
  assigned_client_ids uuid[] not null default '{}',
  avatar_initials text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.client_files (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  category text not null default 'brand_guide',
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  file_size bigint not null default 0,
  storage_path text not null,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. CONTENT PLANS (STEPS 1-3)
-- ----------------------------------------------------------------------------
create table if not exists public.content_plans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  title text not null,
  month_key text not null,
  stage public.plan_stage not null default 'brief',
  brief_notes text not null default '',
  strategy_summary text not null default '',
  promotion_notes text not null default '',
  owner_id uuid references public.profiles(id),
  greenlit_at timestamptz,
  greenlit_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.content_plans(id) on delete cascade,
  title text not null,
  platform text not null default 'Instagram',
  format public.content_format not null default 'static',
  scheduled_post_date date not null,
  caption text not null default '',
  hashtags text not null default '',
  creative_brief text not null default '',
  boost_planned boolean not null default false,
  boost_budget numeric(14,2) not null default 0,
  assigned_creative_id uuid references public.profiles(id),
  sort_order integer not null default 0
);

-- ----------------------------------------------------------------------------
-- 5. CONTENT PIECES & VERSIONS (STEPS 4-7)
-- ----------------------------------------------------------------------------
create table if not exists public.content_pieces (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  plan_id uuid references public.content_plans(id) on delete set null,
  plan_item_id uuid references public.plan_items(id) on delete set null,
  title text not null,
  platform text not null default 'Instagram',
  format public.content_format not null default 'static',
  stage public.piece_stage not null default 'produce',
  holder_role text not null default 'graphic_designer',
  assignee_id uuid references public.profiles(id),
  scheduled_post_date date not null,
  stage_entered_at timestamptz not null default now(),
  creative_brief text not null default '',
  caption text not null default '',
  hashtags text not null default '',
  boost_planned boolean not null default false,
  boost_budget numeric(14,2) not null default 0,
  revision_count integer not null default 0,
  locked_posting_pack jsonb,
  live_post_link text,
  posted_at timestamptz,
  posted_on_schedule boolean,
  boost_spend numeric(14,2) default 0,
  boost_reach integer default 0,
  boost_impressions integer default 0,
  boost_engagements integer default 0,
  boost_clicks integer default 0,
  boost_conversions integer default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.piece_versions (
  id uuid primary key default gen_random_uuid(),
  piece_id uuid not null references public.content_pieces(id) on delete cascade,
  version_number integer not null,
  notes text not null default '',
  uploaded_by_id uuid references public.profiles(id),
  uploaded_by_name text not null default '',
  files jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.handoff_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade,
  plan_id uuid references public.content_plans(id) on delete cascade,
  piece_id uuid references public.content_pieces(id) on delete cascade,
  action text not null,
  from_stage text,
  to_stage text,
  from_role text,
  to_role text,
  actor_id uuid references public.profiles(id),
  actor_name text not null,
  actor_role text not null,
  note text not null default '',
  duration_hours numeric(8,2),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. INVOICES, PAYMENTS, RECEIPTS & REPORTS
-- ----------------------------------------------------------------------------
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  client_id uuid not null references public.clients(id) on delete cascade,
  plan_id uuid references public.content_plans(id) on delete set null,
  currency text not null default 'LKR',
  issue_date date not null default current_date,
  due_date date not null,
  subtotal numeric(14,2) not null default 0,
  sscl_amount numeric(14,2) not null default 0,
  vat_amount numeric(14,2) not null default 0,
  total_amount numeric(14,2) not null default 0,
  amount_paid numeric(14,2) not null default 0,
  status public.invoice_status not null default 'issued',
  line_items jsonb not null default '[]'::jsonb,
  notes text not null default '',
  issued_trigger text not null default 'Greenlight',
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  payment_method text not null default 'Bank Transfer',
  reference text not null default '',
  paid_at timestamptz not null default now(),
  recorded_by_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  payment_id uuid not null references public.payments(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  currency text not null default 'LKR',
  amount numeric(14,2) not null,
  balance_after numeric(14,2) not null default 0,
  issued_at timestamptz not null default now(),
  issued_by_name text not null default 'BATON Finance Automation'
);

create table if not exists public.campaign_reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  month_key text not null,
  title text not null,
  executive_summary text not null default '',
  metrics_snapshot jsonb not null default '{}'::jsonb,
  published_to_client boolean not null default false,
  published_at timestamptz,
  created_by_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.reminders_log (
  id uuid primary key default gen_random_uuid(),
  recipient_email text not null,
  recipient_name text not null,
  recipient_role text not null,
  subject text not null,
  summary text not null,
  channel text not null default 'in_app',
  delivery_status text not null default 'delivered',
  sent_by_name text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.review_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  client_id uuid not null references public.clients(id) on delete cascade,
  plan_id uuid references public.content_plans(id) on delete cascade,
  pin_code text,
  expires_at timestamptz,
  active boolean not null default true,
  created_by_name text not null default '',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7. HELPER FUNCTIONS & ROW-LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
create or replace function public.is_approved_staff()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.approval_status = 'approved'
      and not (p.roles = array['client'])
  );
$$;

create or replace function public.can_access_client(target_client_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.approval_status = 'approved'
      and (
        not (p.roles = array['client'])
        or target_client_id = any(p.assigned_client_ids)
      )
  );
$$;

alter table public.agency_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.client_files enable row level security;
alter table public.content_plans enable row level security;
alter table public.plan_items enable row level security;
alter table public.content_pieces enable row level security;
alter table public.piece_versions enable row level security;
alter table public.handoff_logs enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.receipts enable row level security;
alter table public.campaign_reports enable row level security;
alter table public.reminders_log enable row level security;
alter table public.review_links enable row level security;

-- Staff & Client policies
create policy "Approved users read agency settings" on public.agency_settings
  for select using (auth.uid() is not null);
create policy "Admins manage agency settings" on public.agency_settings
  for all using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and 'admin_ceo' = any(p.roles))
  );

create policy "Users read own profile or staff reads all" on public.profiles
  for select using (id = auth.uid() or public.is_approved_staff());
create policy "Users insert own profile" on public.profiles
  for insert with check (id = auth.uid());
create policy "Admins update profiles" on public.profiles
  for update using (
    id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and 'admin_ceo' = any(p.roles))
  );

create policy "Scoped read clients" on public.clients
  for select using (public.can_access_client(id));
create policy "Staff write clients" on public.clients
  for all using (public.is_approved_staff());

create policy "Scoped read client files" on public.client_files
  for select using (public.can_access_client(client_id));
create policy "Staff write client files" on public.client_files
  for all using (public.is_approved_staff());

create policy "Scoped read plans" on public.content_plans
  for select using (public.can_access_client(client_id));
create policy "Staff or client greenlight update plans" on public.content_plans
  for all using (public.can_access_client(client_id));

create policy "Scoped read plan items" on public.plan_items
  for select using (
    exists (select 1 from public.content_plans cp where cp.id = plan_id and public.can_access_client(cp.client_id))
  );
create policy "Staff write plan items" on public.plan_items
  for all using (
    exists (select 1 from public.content_plans cp where cp.id = plan_id and public.is_approved_staff())
  );

create policy "Scoped read pieces" on public.content_pieces
  for select using (public.can_access_client(client_id));
create policy "Scoped update pieces" on public.content_pieces
  for all using (public.can_access_client(client_id));

create policy "Scoped read versions" on public.piece_versions
  for select using (
    exists (select 1 from public.content_pieces p where p.id = piece_id and public.can_access_client(p.client_id))
  );
create policy "Staff write versions" on public.piece_versions
  for all using (
    exists (select 1 from public.content_pieces p where p.id = piece_id and public.is_approved_staff())
  );

create policy "Scoped read logs" on public.handoff_logs
  for select using (client_id is null or public.can_access_client(client_id));
create policy "Scoped append logs" on public.handoff_logs
  for insert with check (client_id is null or public.can_access_client(client_id));

create policy "Scoped read invoices" on public.invoices
  for select using (public.can_access_client(client_id));
create policy "Staff write invoices" on public.invoices
  for all using (public.is_approved_staff());

create policy "Scoped read payments" on public.payments
  for select using (public.can_access_client(client_id));
create policy "Staff write payments" on public.payments
  for all using (public.is_approved_staff());

create policy "Scoped read receipts" on public.receipts
  for select using (public.can_access_client(client_id));
create policy "Staff write receipts" on public.receipts
  for all using (public.is_approved_staff());

create policy "Scoped read reports" on public.campaign_reports
  for select using (public.can_access_client(client_id));
create policy "Staff write reports" on public.campaign_reports
  for all using (public.is_approved_staff());

create policy "Staff read/write reminders" on public.reminders_log
  for all using (public.is_approved_staff());

create policy "Public read active review links by token" on public.review_links
  for select using (active = true);
create policy "Staff write review links" on public.review_links
  for all using (public.is_approved_staff());

-- ----------------------------------------------------------------------------
-- 8. STORAGE BUCKETS
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('brand-assets', 'brand-assets', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('content-deliverables', 'content-deliverables', true)
on conflict (id) do nothing;
