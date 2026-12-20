-- Admins see every stored file, also one whose record is already gone. Without this, removing a
-- file after deleting its work silently did nothing (storage checks read access before deleting).

drop policy "Readable work files" on storage.objects;

create policy "Readable work files" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'work-files'
    and (
      (select public.has_role('admin'))
      or exists (
        select 1 from public.work_files f
        where f.storage_path = storage.objects.name and public.can_read_file(f.id)
      )
    )
  );
