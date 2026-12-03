-- Cruxle accounts: one synced copy of each learner's progress, and verified test results.
-- Run in the Supabase SQL editor (or `supabase db push`). Safe to run again.

-- ---------------------------------------------------------------- learner_state
-- The whole learner model (the same JSON the app keeps in localStorage), one row per user.
-- The app merges before writing, so two devices can't erase each other's work.
create table if not exists public.learner_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  state      jsonb not null check (octet_length(state::text) < 4000000),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists learner_state_touch on public.learner_state;
create trigger learner_state_touch
  before insert or update on public.learner_state
  for each row execute function public.touch_updated_at();

alter table public.learner_state enable row level security;

drop policy if exists "Learners read their own progress" on public.learner_state;
create policy "Learners read their own progress"
  on public.learner_state for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Learners save their own progress" on public.learner_state;
create policy "Learners save their own progress"
  on public.learner_state for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Learners update their own progress" on public.learner_state;
create policy "Learners update their own progress"
  on public.learner_state for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Learners delete their own progress" on public.learner_state;
create policy "Learners delete their own progress"
  on public.learner_state for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- assessment_results
-- Baseline and week-6 final scores. Written only by the server (secret key) after it
-- verifies the signed receipt from grading, so a score here was earned in a real test.
-- Learners can read their own rows; there is deliberately no insert/update policy.
create table if not exists public.assessment_results (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('baseline', 'final')),
  form        text not null check (form in ('A', 'B')),
  score       numeric(5, 1) not null check (score between 0 and 100),
  solved      integer not null check (solved >= 0),
  test_date   date not null,
  started_at  timestamptz not null,
  graded_at   timestamptz not null,
  receipt     text not null unique,
  created_at  timestamptz not null default now(),
  unique (user_id, kind)
);

create index if not exists assessment_results_user_idx on public.assessment_results (user_id);

alter table public.assessment_results enable row level security;

drop policy if exists "Learners read their own results" on public.assessment_results;
create policy "Learners read their own results"
  on public.assessment_results for select to authenticated
  using ((select auth.uid()) = user_id);
