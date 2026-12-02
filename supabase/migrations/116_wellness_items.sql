-- =====================================================================
-- 116: weekly wellness broken into 5 ratings (1–5, 5 = best), after the
-- McLean et al. (2010) wellness questionnaire: sleep, energy (fatigue),
-- soreness, stress, mood. The overall wellness (1–10) is worked out from
-- them, so existing graphs and flags keep working. Old check-ins stay as
-- they are (items empty).
-- =====================================================================
alter table public.weekly_checkins
  add column if not exists sleep    int check (sleep    between 1 and 5),
  add column if not exists energy   int check (energy   between 1 and 5),
  add column if not exists soreness int check (soreness between 1 and 5),
  add column if not exists stress   int check (stress   between 1 and 5),
  add column if not exists mood     int check (mood     between 1 and 5);
