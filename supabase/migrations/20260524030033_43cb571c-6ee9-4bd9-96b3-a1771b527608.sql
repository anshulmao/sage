
-- =========== Tables ===========

create table public.patient_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  date_of_birth date,
  sex text,
  streak_count int not null default 0,
  last_checkin_at timestamptz,
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conditions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  condition_type text not null,
  label text,
  diagnosis_date date,
  status text not null default 'active',
  notes text,
  source text not null default 'onboarding',
  created_at timestamptz not null default now()
);
create index on public.conditions(user_id);

create table public.medications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  dosage text,
  frequency text,
  times_of_day text[] not null default '{}',
  start_date date,
  is_active boolean not null default true,
  source text not null default 'onboarding',
  created_at timestamptz not null default now()
);
create index on public.medications(user_id);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at timestamptz not null default now(),
  mood_score int,
  pain_score int,
  medications_taken jsonb not null default '{}'::jsonb,
  symptoms text[] not null default '{}',
  condition_metrics jsonb not null default '{}'::jsonb,
  dynamic_answers jsonb not null default '[]'::jsonb,
  ai_summary text,
  streak_day int
);
create index on public.check_ins(user_id, logged_at desc);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  doctor_name text,
  specialty text,
  visited_at timestamptz not null default now(),
  recording_url text,
  transcript text,
  extracted_data jsonb not null default '{}'::jsonb,
  is_upcoming boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.visits(user_id, visited_at desc);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  specialty text not null,
  doctor_name text,
  preferred_date date not null,
  preferred_time_slot text not null,
  reason text,
  consultation_type text not null default 'video',
  status text not null default 'confirmed',
  confirmation_code text not null,
  created_at timestamptz not null default now()
);
create index on public.appointments(user_id, preferred_date);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_path text not null,
  file_type text,
  document_label text,
  category text not null default 'other',
  uploaded_at timestamptz not null default now(),
  ai_summary text,
  extracted_findings jsonb not null default '{}'::jsonb,
  actionable_steps text[] not null default '{}'
);
create index on public.documents(user_id, uploaded_at desc);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_type text not null,
  logged_at timestamptz not null default now(),
  title text not null,
  summary text,
  linked_id uuid,
  metadata jsonb not null default '{}'::jsonb
);
create index on public.activities(user_id, logged_at desc);

create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  message_count int not null default 0,
  session_summary text,
  messages jsonb not null default '[]'::jsonb
);
create index on public.chat_sessions(user_id, started_at desc);

create table public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  insight_type text not null,
  content text not null,
  severity text not null default 'info',
  is_read boolean not null default false,
  generated_at timestamptz not null default now(),
  expires_at timestamptz
);
create index on public.ai_insights(user_id, generated_at desc);

-- =========== RLS ===========

alter table public.patient_profiles enable row level security;
alter table public.conditions enable row level security;
alter table public.medications enable row level security;
alter table public.check_ins enable row level security;
alter table public.visits enable row level security;
alter table public.appointments enable row level security;
alter table public.documents enable row level security;
alter table public.activities enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.ai_insights enable row level security;

-- Owner-only policies (per-table)
create policy "own profile select" on public.patient_profiles for select using (auth.uid() = id);
create policy "own profile insert" on public.patient_profiles for insert with check (auth.uid() = id);
create policy "own profile update" on public.patient_profiles for update using (auth.uid() = id);

do $$
declare t text;
begin
  for t in select unnest(array['conditions','medications','check_ins','visits','appointments','documents','activities','chat_sessions','ai_insights'])
  loop
    execute format('create policy "own select" on public.%I for select using (auth.uid() = user_id);', t);
    execute format('create policy "own insert" on public.%I for insert with check (auth.uid() = user_id);', t);
    execute format('create policy "own update" on public.%I for update using (auth.uid() = user_id);', t);
    execute format('create policy "own delete" on public.%I for delete using (auth.uid() = user_id);', t);
  end loop;
end $$;

-- =========== Auto-create profile on signup ===========

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.patient_profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =========== updated_at trigger for profiles ===========

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.patient_profiles
  for each row execute function public.touch_updated_at();

-- =========== Storage buckets ===========

insert into storage.buckets (id, name, public) values ('documents', 'documents', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('recordings', 'recordings', false) on conflict do nothing;

create policy "documents own read" on storage.objects for select
  using (bucket_id = 'documents' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "documents own write" on storage.objects for insert
  with check (bucket_id = 'documents' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "documents own delete" on storage.objects for delete
  using (bucket_id = 'documents' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "recordings own read" on storage.objects for select
  using (bucket_id = 'recordings' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "recordings own write" on storage.objects for insert
  with check (bucket_id = 'recordings' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "recordings own delete" on storage.objects for delete
  using (bucket_id = 'recordings' and auth.uid()::text = (storage.foldername(name))[1]);
