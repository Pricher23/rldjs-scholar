-- Used once by data/import.mjs after loading the spreadsheet, so the next work added on the site
-- continues the numbering (RLDJS-0301). Only the server-side secret key may call it.

create function public.sync_work_public_id_seq() returns bigint
language sql security definer set search_path = '' as $$
  select setval('public.work_public_id_seq',
                greatest((select max(substring(public_id from 7)::int) from public.works), 1));
$$;

revoke execute on function public.sync_work_public_id_seq() from public, anon, authenticated;
grant execute on function public.sync_work_public_id_seq() to service_role;
