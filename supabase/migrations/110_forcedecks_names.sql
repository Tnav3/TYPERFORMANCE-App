-- =====================================================================
-- 110: ForceDecks test names in title case, like every other test name (migration 012).
-- =====================================================================
update public.test_definitions t set name = v.new
from (values
  ('Abalakov jump (ForceDecks)', 'Abalakov Jump (ForceDecks)'),
  ('Athletic shoulder test (ForceDecks)', 'Athletic Shoulder Test (ForceDecks)'),
  ('CMJ rebound (ForceDecks)', 'CMJ Rebound (ForceDecks)'),
  ('Drop jump (ForceDecks)', 'Drop Jump (ForceDecks)'),
  ('Hop test (ForceDecks)', 'Hop Test (ForceDecks)'),
  ('Isometric belt squat (ForceDecks)', 'Isometric Belt Squat (ForceDecks)'),
  ('Isometric push-up (ForceDecks)', 'Isometric Push-Up (ForceDecks)'),
  ('Isometric squat (ForceDecks)', 'Isometric Squat (ForceDecks)'),
  ('Land and hold (ForceDecks)', 'Land and Hold (ForceDecks)'),
  ('Loaded CMJ (ForceDecks)', 'Loaded CMJ (ForceDecks)'),
  ('Loaded squat jump (ForceDecks)', 'Loaded Squat Jump (ForceDecks)'),
  ('Quiet stand (ForceDecks)', 'Quiet Stand (ForceDecks)'),
  ('Single leg drop jump (ForceDecks)', 'Single Leg Drop Jump (ForceDecks)'),
  ('Single leg hamstring isometric (ForceDecks)', 'Single Leg Hamstring Isometric (ForceDecks)'),
  ('Single leg hop and return (ForceDecks)', 'Single Leg Hop and Return (ForceDecks)'),
  ('Single leg hop test (ForceDecks)', 'Single Leg Hop Test (ForceDecks)'),
  ('Single leg land and hold (ForceDecks)', 'Single Leg Land and Hold (ForceDecks)'),
  ('Single leg rebound jump (ForceDecks)', 'Single Leg Rebound Jump (ForceDecks)'),
  ('Single leg stand (ForceDecks)', 'Single Leg Stand (ForceDecks)'),
  ('Squat assessment (ForceDecks)', 'Squat Assessment (ForceDecks)'),
  ('Squat jump (ForceDecks)', 'Squat Jump (ForceDecks)')
) as v(old, new)
where t.name = v.old;
