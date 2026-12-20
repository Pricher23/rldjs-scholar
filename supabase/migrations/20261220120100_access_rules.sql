-- Who may read and write what (SPEC section 4).
-- Visitors read the bibliography and public files. Only users with the admin role write anything.
-- Every policy goes through has_role() and can_read_file(), so a change of policy (for example a
-- future "member" role) means changing those two functions, not every policy.

create function public.has_role(wanted public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = wanted
  );
$$;

create function public.can_read_file(file_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.work_files f
    where f.id = file_id
      and (f.visibility = 'public' or public.has_role('admin'))
  );
$$;

-- Table privileges: visitors may only read; signed-in users may try to write, and RLS lets only admins.
revoke all on all tables in schema public from anon, authenticated;
-- Tables added by later migrations start with no access for visitors; each must grant what it needs.
alter default privileges in schema public revoke all on tables from anon;
revoke all on all sequences in schema public from anon, authenticated;

grant select on
  public.works, public.work_files, public.people, public.work_people,
  public.institutions, public.work_institutions, public.subjects, public.work_subjects,
  public.original_works, public.work_originals, public.other_names, public.site_settings
  to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;

-- Turn RLS on for every table.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Readable by everyone, writable by admins.
do $$
declare t text;
begin
  foreach t in array array[
    'works', 'people', 'work_people', 'institutions', 'work_institutions', 'subjects',
    'work_subjects', 'original_works', 'work_originals', 'other_names', 'site_settings'
  ] loop
    execute format(
      'create policy "Anyone can read" on public.%I for select to anon, authenticated using (true)', t);
    execute format(
      'create policy "Admins can insert" on public.%I for insert to authenticated with check ((select public.has_role(''admin'')))', t);
    execute format(
      'create policy "Admins can update" on public.%I for update to authenticated using ((select public.has_role(''admin''))) with check ((select public.has_role(''admin'')))', t);
    execute format(
      'create policy "Admins can delete" on public.%I for delete to authenticated using ((select public.has_role(''admin'')))', t);
  end loop;
end $$;

-- Admin only: the compiler's notes and the review queue.
do $$
declare t text;
begin
  foreach t in array array['works_internal', 'review_items'] loop
    execute format(
      'create policy "Admins can do everything" on public.%I for all to authenticated using ((select public.has_role(''admin''))) with check ((select public.has_role(''admin'')))', t);
  end loop;
end $$;

-- Files: visitors see the rows of public files only.
create policy "Readable files" on public.work_files
  for select to anon, authenticated using (public.can_read_file(id));
create policy "Admins can insert" on public.work_files
  for insert to authenticated with check ((select public.has_role('admin')));
create policy "Admins can update" on public.work_files
  for update to authenticated using ((select public.has_role('admin'))) with check ((select public.has_role('admin')));
create policy "Admins can delete" on public.work_files
  for delete to authenticated using ((select public.has_role('admin')));

-- Roles: users can see their own. Admins are added in the SQL editor (see README), never from the site.
create policy "Users can read their own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.user_roles from authenticated;

-- ── Storage: one private bucket, read through can_read_file ──────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('work-files', 'work-files', false, 52428800,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Readable work files" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'work-files'
    and exists (
      select 1 from public.work_files f
      where f.storage_path = storage.objects.name and public.can_read_file(f.id)
    )
  );
create policy "Admins can upload work files" on storage.objects
  for insert to authenticated with check (bucket_id = 'work-files' and (select public.has_role('admin')));
create policy "Admins can change work files" on storage.objects
  for update to authenticated using (bucket_id = 'work-files' and (select public.has_role('admin')));
create policy "Admins can delete work files" on storage.objects
  for delete to authenticated using (bucket_id = 'work-files' and (select public.has_role('admin')));
