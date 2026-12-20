-- An original that no Romanian edition links to any more (its last work was deleted or unlinked)
-- is removed, with its other titles.

create function public.remove_orphan_original() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.original_works o
  where o.id = old.original_work_id
    and not exists (select 1 from public.work_originals wo where wo.original_work_id = o.id);
  return null;
end;
$$;

revoke execute on function public.remove_orphan_original() from public, anon, authenticated;

create trigger work_originals_remove_orphan
  after delete on public.work_originals
  for each row execute function public.remove_orphan_original();
