-- =====================================================================
-- 112: program-only buyers.
--  profiles.plan_tier: 'coaching' (1:1 online clients, everyone so far) or 'program'
--  (signed up by buying a shop program). Program buyers keep the program, trophy cabinet,
--  calculators, testing and chat; weekly check-ins/load monitoring and the nutrition,
--  macros and meal plan features are off, and the app shows them as 1:1 coaching previews.
--  The coach can move anyone between tiers (switching the features back on or off).
-- =====================================================================
alter table public.profiles add column if not exists plan_tier text not null default 'coaching'
  check (plan_tier in ('coaching', 'program'));

-- New signups who arrive with a shop purchase (and no coaching plan from GHL) start as program buyers.
create or replace function public.set_program_tier_on_signup()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.role = 'athlete' and new.plan_key is null
     and exists (select 1 from shop_purchases where email = lower(new.email) and status = 'pending') then
    new.plan_tier     := 'program';
    new.feat_checkin  := false;
    new.feat_nutrition := false;
    new.feat_macros   := false;
    new.feat_mealplan := false;
  end if;
  return new;
end;
$$;
revoke execute on function public.set_program_tier_on_signup() from public, anon, authenticated;
drop trigger if exists profiles_program_tier on public.profiles;
create trigger profiles_program_tier before insert on public.profiles
  for each row execute function public.set_program_tier_on_signup();

-- Clients can't change their own tier.
create or replace function public.guard_plan_tier()
returns trigger language plpgsql
as $$
begin
  if current_user = 'authenticated' and not public.is_coach() and new.plan_tier is distinct from old.plan_tier then
    raise exception 'Only the coach can change which features you have';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_guard_plan_tier on public.profiles;
create trigger profiles_guard_plan_tier before update on public.profiles
  for each row execute function public.guard_plan_tier();
