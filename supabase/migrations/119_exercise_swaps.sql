-- =====================================================================
-- 119: coach-recommended swaps per exercise. Shown first (with the coach's note) when a
-- client swaps: for "no equipment", for "pain or niggle", or for any reason.
-- =====================================================================
create table if not exists public.exercise_swaps (
  exercise_id uuid not null references public.exercises (id) on delete cascade,
  swap_id     uuid not null references public.exercises (id) on delete cascade,
  reason      text not null default 'any' check (reason in ('any', 'equipment', 'pain')),
  note        text check (note is null or length(note) <= 200),
  sort        smallint not null default 0,
  created_at  timestamptz not null default now(),
  primary key (exercise_id, swap_id, reason),
  check (exercise_id <> swap_id)
);
alter table public.exercise_swaps enable row level security;

drop policy if exists "exercise_swaps_read" on public.exercise_swaps;
create policy "exercise_swaps_read" on public.exercise_swaps
  for select to authenticated using (true);
drop policy if exists "exercise_swaps_coach" on public.exercise_swaps;
create policy "exercise_swaps_coach" on public.exercise_swaps
  for all to authenticated using (public.is_coach()) with check (public.is_coach());

create index if not exists exercise_swaps_swap on public.exercise_swaps (swap_id);
