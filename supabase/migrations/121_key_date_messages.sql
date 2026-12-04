-- =====================================================================
-- 121: messages at key dates
--  1. Protocol messages: a program/protocol can carry messages for set points
--     ("Week 2 Day 1, 7am: how's the knee?"), optionally with a form. When the
--     program is put on a client's calendar they're scheduled from its start date.
--     Removing the block's upcoming workouts also drops its unsent messages.
--  2. "After a fight" also fires from fights logged in My fights, not only the
--     fight date on the profile.
--  3. Unread nudge: you get a notification when client messages have waited
--     longer than you choose (default 24 h). Once per wait, at most every 12 h.
--  4. Quick replies: your saved answers to insert into chat in one tap.
-- =====================================================================

-- 1. Protocol messages ------------------------------------------------------
create table if not exists public.program_messages (
  id          uuid primary key default gen_random_uuid(),
  program_id  uuid not null references public.programs (id) on delete cascade,
  week_no     int  not null check (week_no between 1 and 52),
  day_no      int  not null check (day_no between 1 and 7),
  send_time   time not null default '07:00',
  body        text not null check (length(btrim(body)) between 1 and 2000),
  form_id     uuid references public.forms (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists program_messages_program on public.program_messages (program_id, week_no, day_no);
alter table public.program_messages enable row level security;
drop policy if exists "program_messages_coach" on public.program_messages;
create policy "program_messages_coach" on public.program_messages
  for all to authenticated using (public.is_coach()) with check (public.is_coach());

alter table public.scheduled_messages add column if not exists assignment_id uuid references public.assignments (id) on delete cascade;
create index if not exists scheduled_messages_assignment on public.scheduled_messages (assignment_id) where assignment_id is not null;

create or replace function private.schedule_program_messages()
returns trigger language plpgsql security definer set search_path = public, private
as $$
declare m record; who uuid; day date; sender uuid;
begin
  if new.program_id is null then return new; end if;
  sender := coalesce(auth.uid(), (select id from profiles where role = 'coach' order by created_at limit 1));
  if sender is null then return new; end if;
  for m in select * from program_messages where program_id = new.program_id loop
    day := new.start_date + (m.week_no - 1) * 7 + (m.day_no - 1);
    -- skip key points already in the past (a block started late or copied mid-way)
    if ((day + m.send_time) at time zone 'Australia/Sydney') <= now() then continue; end if;
    for who in
      select new.athlete_id where new.athlete_id is not null
      union select gm.athlete_id from group_members gm where new.group_id is not null and gm.group_id = new.group_id
    loop
      insert into scheduled_messages (created_by, body, target, athlete_id, repeat, time_of_day, next_send_at, assignment_id)
      values (sender, m.body, 'athlete', who, 'none', m.send_time, (day + m.send_time) at time zone 'Australia/Sydney', new.id);
      if m.form_id is not null then
        -- a one-off form from that day; leaves an existing repeating form alone
        insert into form_assignments (form_id, athlete_id, repeat, starts_on, active)
        values (m.form_id, who, 'once', day, true)
        on conflict (form_id, athlete_id) do nothing;
      end if;
    end loop;
  end loop;
  return new;
end;
$$;
revoke execute on function private.schedule_program_messages() from public, anon, authenticated;
drop trigger if exists assignments_program_messages on public.assignments;
create trigger assignments_program_messages after insert on public.assignments
  for each row execute function private.schedule_program_messages();

-- Removing a block's upcoming workouts also removes its unsent messages
create or replace function private.drop_block_messages()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  delete from scheduled_messages
  where assignment_id = old.assignment_id and last_sent_at is null
    and not exists (select 1 from workouts w where w.assignment_id = old.assignment_id and w.workout_date >= public.sydney_today());
  return old;
end;
$$;
revoke execute on function private.drop_block_messages() from public, anon, authenticated;
drop trigger if exists workouts_drop_block_messages on public.workouts;
create trigger workouts_drop_block_messages after delete on public.workouts
  for each row when (old.assignment_id is not null) execute function private.drop_block_messages();

-- 2. After a fight, from logged fights too ----------------------------------
create or replace function private.automation_fight_matches(a public.automations, today date)
returns table (athlete_id uuid, detail text) language sql stable set search_path = public
as $$
  select distinct f.athlete_id, 'fought ' || f.fought_on::text
  from fights f join profiles p on p.id = f.athlete_id
  where a.trigger = 'fight_done' and p.role = 'athlete' and p.status = 'active'
    and f.fought_on = today - a.threshold
    -- the profile-date rule already caught it
    and p.next_fight_date is distinct from f.fought_on and p.second_fight_date is distinct from f.fought_on
$$;
create or replace function private.automation_matches(a public.automations, today date)
returns table (athlete_id uuid, detail text) language sql stable set search_path = public, private
as $$
  select * from private.automation_base_matches(a, today)
  union all
  select * from private.automation_goal_matches(a, today)
  union all
  select * from private.automation_trial_matches(a, today)
  union all
  select * from private.automation_fight_matches(a, today)
$$;

-- 3. Unread nudge -----------------------------------------------------------
alter table public.app_settings add column if not exists unread_nudge_hours int
  check (unread_nudge_hours is null or unread_nudge_hours between 1 and 168);
alter table public.app_settings add column if not exists unread_nudged_at timestamptz;
update public.app_settings set unread_nudge_hours = 24 where unread_nudge_hours is null and unread_nudged_at is null;

create or replace function public.nudge_unread(p_now timestamptz default now())
returns int language plpgsql security definer set search_path = public
as $$
declare hrs int; last timestamptz; waiting int; names text; c record; n int := 0;
begin
  if auth.uid() is not null then raise exception 'permission denied'; end if;
  select unread_nudge_hours, unread_nudged_at into hrs, last from app_settings limit 1;
  if hrs is null then return 0; end if;                                 -- switched off
  if last is not null and last > p_now - interval '12 hours' then return 0; end if;
  select count(*), string_agg(nm, ', ') into waiting, names from (
    select coalesce(split_part(p.full_name, ' ', 1), 'A client') || case when count(*) > 1 then ' (' || count(*) || ')' else '' end nm
    from messages m join profiles p on p.id = m.athlete_id
    where m.sender_id = m.athlete_id and m.read_at is null and m.created_at < p_now - make_interval(hours => hrs)
    group by p.full_name order by min(m.created_at) limit 5
  ) x;
  if coalesce(waiting, 0) = 0 then return 0; end if;
  for c in select id from profiles where role = 'coach' and status = 'active' loop
    insert into notifications (user_id, kind, title, body, url)
    values (c.id, 'reminder', 'Messages waiting over ' || hrs || ' h', left('Still to answer: ' || names, 200), '/coach/messages');
    n := n + 1;
  end loop;
  update app_settings set unread_nudged_at = p_now where id;
  return n;
end;
$$;
revoke execute on function public.nudge_unread(timestamptz) from public, anon, authenticated;

do $$
begin
  perform cron.schedule('unread-nudge-hourly', '23 * * * *', 'select public.nudge_unread()');
exception when others then null;   -- not available (e.g. local tests)
end $$;

-- 4. Quick replies ----------------------------------------------------------
create table if not exists public.quick_replies (
  id          uuid primary key default gen_random_uuid(),
  label       text not null check (length(btrim(label)) between 1 and 40),
  body        text not null check (length(btrim(body)) between 1 and 1000),
  sort        int  not null default 100,
  created_at  timestamptz not null default now()
);
alter table public.quick_replies enable row level security;
drop policy if exists "quick_replies_coach" on public.quick_replies;
create policy "quick_replies_coach" on public.quick_replies
  for all to authenticated using (public.is_coach()) with check (public.is_coach());

-- Starting set: edit or delete freely
insert into public.quick_replies (label, body, sort)
select * from (values
  ('Got it', 'Got it, thanks! I''ll take a look and get back to you today.', 10),
  ('Nice work', 'Great work, keep it up! 💪', 20),
  ('Pain check', 'Thanks for letting me know. Where exactly is it, and how bad out of 10, during and after? Swap to the coach-recommended option for now and keep it under 3/10.', 30),
  ('Log it', 'Can you log it in the app so I can see the numbers? Thanks!', 40),
  ('Call?', 'Easier to chat about this quickly. Are you free for a 10-minute call today or tomorrow?', 50)
) v(label, body, sort)
where not exists (select 1 from public.quick_replies);
