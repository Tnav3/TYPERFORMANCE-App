-- =====================================================================
-- 118: the coach can log a client's training sessions and pre-session
-- readiness for them (from "View as client"), as 052 already allows for
-- workout logs. Before this, finishing a workout as the coach silently failed
-- to add the session to the client's weekly load.
-- Locked weeks and future dates are still refused by the date guards.
-- =====================================================================
drop policy if exists "sessions_insert" on public.training_sessions;
create policy "sessions_insert" on public.training_sessions
  for insert to authenticated
  with check ((athlete_id = auth.uid() and public.is_active_user()) or public.is_coach());
drop policy if exists "sessions_update" on public.training_sessions;
create policy "sessions_update" on public.training_sessions
  for update to authenticated
  using ((athlete_id = auth.uid() and public.is_active_user()) or public.is_coach())
  with check ((athlete_id = auth.uid() and public.is_active_user()) or public.is_coach());
drop policy if exists "sessions_delete" on public.training_sessions;
create policy "sessions_delete" on public.training_sessions
  for delete to authenticated
  using (((athlete_id = auth.uid() and public.is_active_user()) or public.is_coach()) and session_date >= public.editable_from());

drop policy if exists "readiness_write" on public.readiness;
create policy "readiness_write" on public.readiness
  for all to authenticated
  using ((athlete_id = auth.uid() and public.is_active_user()) or public.is_coach())
  with check ((athlete_id = auth.uid() and public.is_active_user()) or public.is_coach());

-- The session guard refused anything not your own; the coach may now log for a client.
create or replace function public.guard_session_dates()
returns trigger language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  if current_user = 'authenticated' then
    if new.athlete_id is distinct from auth.uid() and not public.is_coach() then
      raise exception 'You can only log your own sessions';
    end if;
    if new.session_date > public.sydney_today() then
      raise exception 'Session date cannot be in the future';
    end if;
    if new.session_date < public.editable_from() then
      raise exception 'That week is locked (older than 4 weeks)';
    end if;
    if tg_op = 'UPDATE' and old.session_date < public.editable_from() then
      raise exception 'That week is locked (older than 4 weeks)';
    end if;
  end if;
  return new;
end;
$$;
