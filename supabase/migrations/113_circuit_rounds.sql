-- =====================================================================
-- 113: circuit results. Rounds completed are stored on the item log of the
-- circuit's first line (where the circuit settings live).
-- =====================================================================
alter table public.item_logs add column if not exists rounds int check (rounds is null or rounds between 0 and 500);
