-- =====================================================================
-- 122: injury flag → check in with the client
-- When a client ticks "niggle" on their weekly check-in, or swaps an exercise
-- for pain mid-workout:
--   * you get a notification straight away (pain swaps already did, 058), and
--   * a check-in message from you goes to them a few minutes later
--     ("How's it feeling, out of 10? ... I'll adjust your sessions").
-- At most one check-in message per client per 3 days. You can turn it off, change
-- the delay and the wording under Messages, or delete a pending one before it sends.
-- =====================================================================
alter table public.app_settings add column if not exists injury_checkin_minutes int default 5
  check (injury_checkin_minutes is null or injury_checkin_minutes between 1 and 240);
alter table public.app_settings add column if not exists injury_checkin_body text
  check (injury_checkin_body is null or length(injury_checkin_body) between 1 and 1000);
update public.app_settings
set injury_checkin_body = 'Hey {first}, I saw {note}. How''s it feeling right now, out of 10, and what makes it worse? Let me know and I''ll modify your sessions so you can keep training around it.'
where injury_checkin_body is null;

create table if not exists public.injury_flags (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  source      text not null check (source in ('checkin', 'pain_swap')),
  note        text,
  message_id  uuid references public.scheduled_messages (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists injury_flags_athlete on public.injury_flags (athlete_id, created_at desc);
alter table public.injury_flags enable row level security;
drop policy if exists "injury_flags_coach" on public.injury_flags;
create policy "injury_flags_coach" on public.injury_flags for select to authenticated using (public.is_coach());

/** Record the flag and, if switched on and not done in the last 3 days, schedule the check-in. */
create or replace function private.injury_checkin(p_athlete uuid, p_source text, p_note text)
returns void language plpgsql security definer set search_path = public, private
as $$
declare mins int; tpl text; first text; coach uuid; msg uuid; recent boolean;
begin
  select injury_checkin_minutes, injury_checkin_body into mins, tpl from app_settings limit 1;
  select exists (select 1 from injury_flags where athlete_id = p_athlete and message_id is not null and created_at > now() - interval '3 days') into recent;
  if mins is not null and tpl is not null and not recent then
    select coalesce(nullif(split_part(full_name, ' ', 1), ''), 'there') into first from profiles where id = p_athlete;
    select id into coach from profiles where role = 'coach' and status = 'active' order by created_at limit 1;
    if coach is not null then
      insert into scheduled_messages (created_by, body, target, athlete_id, repeat, time_of_day, next_send_at)
      values (
        coach,
        left(replace(replace(tpl, '{first}', first), '{note}',
          case when nullif(btrim(p_note), '') is null
               then case p_source when 'pain_swap' then 'you swapped an exercise because of pain' else 'you flagged a niggle' end
               else 'your note: "' || left(btrim(p_note), 200) || '"' end), 2000),
        'athlete', p_athlete, 'none',
        ((now() + make_interval(mins => mins)) at time zone 'Australia/Sydney')::time,
        now() + make_interval(mins => mins))
      returning id into msg;
    end if;
  end if;
  insert into injury_flags (athlete_id, source, note, message_id) values (p_athlete, p_source, left(p_note, 300), msg);
end;
$$;
revoke execute on function private.injury_checkin(uuid, text, text) from public, anon, authenticated;

-- Weekly check-in: niggle ticked (new, or switched on when editing)
create or replace function private.on_checkin_niggle()
returns trigger language plpgsql security definer set search_path = public, private
as $$
declare who text;
begin
  if new.niggle and (tg_op = 'INSERT' or not old.niggle) then
    select coalesce(full_name, 'A client') into who from profiles where id = new.athlete_id;
    insert into notifications (user_id, kind, title, body, url)
    select c.id, 'reminder', 'Niggle flagged', left(who || coalesce(': ' || nullif(btrim(new.niggle_note), ''), ' ticked niggle on their check-in'), 200), '/coach/athlete/' || new.athlete_id
    from profiles c where c.role = 'coach' and c.status = 'active';
    perform private.injury_checkin(new.athlete_id, 'checkin', new.niggle_note);
  end if;
  return null;
end;
$$;
revoke execute on function private.on_checkin_niggle() from public, anon, authenticated;
drop trigger if exists checkin_niggle_flag on public.weekly_checkins;
create trigger checkin_niggle_flag after insert or update of niggle on public.weekly_checkins
  for each row execute function private.on_checkin_niggle();

-- Pain swap: keep the coach notification (058) and add the check-in
create or replace function public.notify_pain_swap()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare who text; what text; athlete uuid;
begin
  if new.swap_reason = 'pain' and (tg_op = 'INSERT' or old.swap_reason is distinct from 'pain' or old.swap_exercise_id is distinct from new.swap_exercise_id) then
    select l.athlete_id into athlete from workout_logs l where l.id = new.log_id;
    select coalesce(full_name, 'A client') into who from profiles where id = athlete;
    select e.name into what from workout_items wi join exercises e on e.id = wi.exercise_id where wi.id = new.item_id;
    insert into notifications (user_id, kind, title, body, url)
    select c.id, 'reminder', 'Swapped for pain', left(who || ' swapped ' || coalesce(what, 'an exercise') || coalesce(': ' || new.swap_note, ''), 200), '/coach/athlete/' || athlete
    from profiles c where c.role = 'coach' and c.status = 'active';
    -- only when the client did it themselves (not you swapping in the builder)
    if athlete = auth.uid() then
      perform private.injury_checkin(athlete, 'pain_swap', coalesce(new.swap_note, what));
    end if;
  end if;
  return null;
end;
$$;
