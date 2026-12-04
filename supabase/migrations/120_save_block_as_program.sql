-- =====================================================================
-- 120: save a client's block (assignment) as a program template in your library.
-- Each workout lands on week/day by its date from the block start. If two workouts
-- share a day, the first is kept and the rest are counted in "skipped".
-- =====================================================================
create or replace function public.save_assignment_as_program(p_assignment uuid, p_name text)
returns jsonb language plpgsql
set search_path = public
as $$
declare src assignments; prog uuid; w record; nd uuid; wk int; dy int; nweeks int; skipped int := 0;
begin
  if not public.is_coach() then raise exception 'Coach only'; end if;
  select * into src from assignments where id = p_assignment;
  if src.id is null then raise exception 'Block not found'; end if;
  if length(btrim(coalesce(p_name, ''))) < 2 then raise exception 'Give the template a name'; end if;

  select greatest(1, least(52, coalesce(max((workout_date - src.start_date) / 7) + 1, 1))) into nweeks
  from workouts where assignment_id = p_assignment and overrides_id is null and workout_date >= src.start_date;

  insert into programs (name, instructions, reveal_weekly, weeks)
  values (left(btrim(p_name), 80), src.instructions, coalesce(src.reveal_weekly, false), nweeks)
  returning id into prog;

  for w in
    select * from workouts
    where assignment_id = p_assignment and overrides_id is null and workout_date >= src.start_date
      and workout_date < src.start_date + nweeks * 7
    order by workout_date, position
  loop
    wk := (w.workout_date - src.start_date) / 7 + 1;
    dy := (w.workout_date - src.start_date) % 7 + 1;
    if exists (select 1 from program_days where program_id = prog and week_no = wk and day_no = dy) then
      skipped := skipped + 1;
      continue;
    end if;
    insert into program_days (program_id, week_no, day_no, title, notes)
    values (prog, wk, dy, left(w.title, 80), w.notes) returning id into nd;
    insert into program_items (day_id, position, kind, exercise_id, block, slot, sets, reps,
      load_type, percent, rpe, load_kg, tempo, rest_sec, title, notes, block_title, velocity, fields, set_plan, is_test, circuit)
    select nd, position, kind, exercise_id, block, slot, sets, reps,
      load_type, percent, rpe, load_kg, tempo, rest_sec, title, notes, block_title, velocity, fields, set_plan, is_test, circuit
    from workout_items where workout_id = w.id;
  end loop;
  return jsonb_build_object('program', prog, 'skipped', skipped);
end;
$$;
