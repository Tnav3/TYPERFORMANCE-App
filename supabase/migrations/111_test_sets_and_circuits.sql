-- =====================================================================
-- 111: testing sets and circuits (columns on program and workout lines).
--  * is_test: the coach marks a line as a testing set. Only testing sets (or a set
--    the client ticks "count as my test" on an old max) update the e1RM.
--  * circuit: set on the FIRST line of a block to run that block as a circuit:
--    {"mode": "rounds"|"amrap"|"emom"|"interval", "rounds": n, "minutes": n,
--     "work_sec": n, "rest_sec": n}. Circuit sets never update the e1RM.
-- Every copy function (assign, copy week, duplicate, shop, ...) is patched to carry
-- the two columns, by rewriting its definition in place.
-- =====================================================================
alter table public.program_items add column if not exists is_test boolean not null default false;
alter table public.workout_items add column if not exists is_test boolean not null default false;
alter table public.program_items add column if not exists circuit jsonb
  check (circuit is null or (jsonb_typeof(circuit) = 'object' and circuit->>'mode' in ('rounds', 'amrap', 'emom', 'interval')));
alter table public.workout_items add column if not exists circuit jsonb
  check (circuit is null or (jsonb_typeof(circuit) = 'object' and circuit->>'mode' in ('rounds', 'amrap', 'emom', 'interval')));

do $$
declare f record; def text;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prosrc like '%velocity, fields, set_plan%'
      and p.prosrc not like '%set_plan, is_test%'
  loop
    def := replace(pg_get_functiondef(f.oid), 'velocity, fields, set_plan', 'velocity, fields, set_plan, is_test, circuit');
    execute def;
  end loop;
end $$;

-- How a set was done, for history ("in a circuit") and so circuits never feed the e1RM.
alter table public.set_logs add column if not exists in_circuit boolean not null default false;
