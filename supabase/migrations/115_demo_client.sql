-- =====================================================================
-- 115: fill a demo account with sample content (for the App Store / Google Play
-- reviewer login, or showing the app to someone). Coach only, and only for an
-- account whose email contains "demo" or "review", so a real client can't be
-- filled by accident. The coach creates the account themselves (sign up as usual).
-- =====================================================================
create or replace function public.seed_demo_client(p_athlete uuid, p_program uuid)
returns int
language plpgsql security definer set search_path = public
as $$
declare em text; mon date; n int;
begin
  if not public.is_coach() then raise exception 'Coach only'; end if;
  select email into em from profiles where id = p_athlete and role = 'athlete';
  if em is null then raise exception 'Client not found'; end if;
  if em !~* '(demo|review)' then raise exception 'Only for demo accounts (email must contain "demo" or "review")'; end if;

  update profiles set
    status = 'active',
    full_name = coalesce(nullif(btrim(full_name), ''), 'Demo Athlete'),
    birthday = coalesce(birthday, date '1998-06-15'),
    sex = coalesce(sex, 'male'),
    profile_completed_at = coalesce(profile_completed_at, now()),
    plan_tier = 'coaching',
    feat_program = true, feat_checkin = true, feat_chat = true, feat_testing = true, feat_1rm = true,
    feat_rpe = true, feat_hr = true, feat_mas = true, feat_fights = true, feat_mobility = true,
    feat_nutrition = true, feat_bodyweight = true, feat_leaderboard = true, feat_habits = true
  where id = p_athlete;

  -- This week's Monday (Sydney), so there's a workout to open today
  mon := (now() at time zone 'Australia/Sydney')::date;
  mon := mon - ((extract(isodow from mon)::int) - 1);
  if not exists (select 1 from assignments where athlete_id = p_athlete) then
    perform public.assign_program(p_program, p_athlete, null, mon);
  end if;

  insert into lift_maxes (athlete_id, lift_key, load_kg, reps, entered_by, saved_on)
  select p_athlete, k, kg, 3, auth.uid(), mon - 7
  from (values ('back_squat', 120), ('bench', 90), ('trap_bar_dl', 160)) as v(k, kg)
  where exists (select 1 from lifts where key = v.k)
    and not exists (select 1 from lift_maxes m where m.athlete_id = p_athlete and m.lift_key = v.k);

  select count(*) into n from workouts where athlete_id = p_athlete;
  return n;
end;
$$;
revoke execute on function public.seed_demo_client(uuid, uuid) from public, anon;
grant execute on function public.seed_demo_client(uuid, uuid) to authenticated;
