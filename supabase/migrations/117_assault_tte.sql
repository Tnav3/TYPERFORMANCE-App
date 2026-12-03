-- =====================================================================
-- 117: Staged time-to-exhaustion test on the Assault Bike (cadence-led),
-- with a guided runner in the app (/tests/assault_tte/run). The protocol
-- (structured warm-up, start RPM, + RPM per stage, stage length, stop rule)
-- lives in app_settings.tte_protocol so the coach can change it; each result
-- saves the protocol it used, so results are only compared like for like.
-- =====================================================================
insert into public.test_definitions (key, name, mode, category, sort_order, instructions) values
  ('assault_tte', 'Staged Time to Exhaustion (Assault Bike)', 'field', 'conditioning', 15,
   E'Use the guided test in the app: it runs the warm-up and calls out every stage.\nSet-up: Assault Bike console on RPM, seat at hip height, a fan or towel nearby, heart-rate strap on if you have one.\nWarm-up (6 min): easy spin, steady, 3 short pick-ups, settle.\nTest: hold the target cadence. Start at 60 RPM; every 2 minutes it goes up 10 RPM.\nThe test ends when you can''t hold within 5 RPM of the target for 10 seconds, or you choose to stop.\nRecord: time to exhaustion, the stage you reached, max heart rate and RPE.\nStop straight away if you get chest pain, dizziness, unusual breathlessness or feel unwell.')
on conflict (key) do nothing;

alter table public.app_settings add column if not exists tte_protocol jsonb;
