-- =====================================================================
-- 114: keep storage lean. Chat videos (form checks included) are removed
-- 30 days after they were sent, once the coach has replied in that thread
-- after the video. The message stays, with a note in place of the video.
-- Runs nightly (3:17 am Sydney) through /api/media/cleanup, because storage
-- files can only be deleted through the Storage API, not with SQL.
-- =====================================================================

-- Videos due for removal (service role only)
create or replace function public.chat_media_to_expire(p_days int default 30, p_limit int default 200)
returns table (id uuid, attachment_path text)
language sql stable security definer set search_path = public
as $$
  select m.id, m.attachment_path
  from messages m
  where m.attachment_kind = 'video'
    and m.attachment_path is not null
    and m.created_at < now() - make_interval(days => p_days)
    and exists (
      select 1 from messages r
      where r.athlete_id = m.athlete_id
        and r.sender_id <> m.athlete_id
        and r.created_at > m.created_at
    )
  order by m.created_at
  limit p_limit;
$$;
revoke execute on function public.chat_media_to_expire(int, int) from public, anon, authenticated;

-- After the files are gone: clear the attachment, keep the message
create or replace function public.mark_chat_media_expired(p_ids uuid[])
returns int
language plpgsql security definer set search_path = public
as $$
declare n int;
begin
  update messages
     set attachment_path = null,
         attachment_kind = null,
         attachment_size = null,
         body = case when btrim(body) = '' then 'Video removed after 30 days to save space.'
                     else left(body || E'\n(Video removed after 30 days to save space.)', 2000) end
   where id = any(p_ids) and attachment_kind = 'video';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.mark_chat_media_expired(uuid[]) from public, anon, authenticated;

create or replace function public.ping_media_cleanup()
returns void language plpgsql security definer set search_path = public, private
as $$
declare u text; s text; b text; h jsonb;
begin
  select value into u from private.settings where key = 'app_url';
  select value into s from private.settings where key = 'push_secret';
  select value into b from private.settings where key = 'vercel_bypass';
  if u is null or s is null then return; end if;
  h := jsonb_build_object('content-type', 'application/json', 'x-typ-secret', s);
  if b is not null then h := h || jsonb_build_object('x-vercel-protection-bypass', b); end if;
  begin
    perform net.http_post(url := u || '/api/media/cleanup', headers := h, body := '{}'::jsonb);
  exception when others then null;
  end;
end;
$$;
revoke execute on function public.ping_media_cleanup() from public, anon, authenticated;

do $$
begin
  perform cron.schedule('media-cleanup-nightly', '17 16 * * *', 'select public.ping_media_cleanup()');
exception when others then null;   -- not available (e.g. local tests)
end $$;
