-- save_work, corrected: it used to unlink all of a work's originals and link them again, and the
-- orphan rule (20261220130100) deleted an original in between if no other edition used it.

create or replace function public.save_work(payload jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  w jsonb := payload -> 'work';
  target_work uuid := nullif(payload ->> 'id', '')::uuid;
  saved_public_id text;
  original jsonb;
  original_id uuid;
  ord bigint;
  kept uuid[] := '{}';
begin
  perform public.require_admin();

  if target_work is null then
    insert into public.works (type, title)
    values ((w ->> 'type')::public.work_type, w ->> 'title')
    returning id into target_work;
  end if;

  update public.works set
    type            = (w ->> 'type')::public.work_type,
    title           = btrim(w ->> 'title'),
    year            = nullif(btrim(w ->> 'year'), '')::int,
    year_note       = nullif(btrim(w ->> 'year_note'), ''),
    edition         = nullif(btrim(w ->> 'edition'), ''),
    volumes         = nullif(btrim(w ->> 'volumes'), '')::int,
    place           = nullif(btrim(w ->> 'place'), ''),
    publisher       = nullif(btrim(w ->> 'publisher'), ''),
    series          = nullif(btrim(w ->> 'series'), ''),
    series_number   = nullif(btrim(w ->> 'series_number'), ''),
    pages           = nullif(btrim(w ->> 'pages'), ''),
    container_title = nullif(btrim(w ->> 'container_title'), ''),
    issue           = nullif(btrim(w ->> 'issue'), ''),
    page_range      = nullif(btrim(w ->> 'page_range'), ''),
    isbn            = nullif(btrim(w ->> 'isbn'), ''),
    issn            = nullif(btrim(w ->> 'issn'), ''),
    translated_from = nullif(btrim(w ->> 'translated_from'), ''),
    url             = nullif(btrim(w ->> 'url'), ''),
    notes           = nullif(btrim(w ->> 'notes'), ''),
    contents        = nullif(btrim(w ->> 'contents'), '')
  where id = target_work
  returning works.public_id into saved_public_id;

  if saved_public_id is null then
    raise exception 'This work no longer exists. It may have been deleted.' using errcode = 'P0002';
  end if;

  insert into public.works_internal (work_id, comments)
  values (target_work, coalesce(btrim(payload ->> 'comments'), ''))
  on conflict on constraint works_internal_pkey do update set comments = excluded.comments;

  -- People, numbered within each role in the order given.
  delete from public.work_people where work_people.work_id = target_work;
  insert into public.work_people (work_id, person_id, role, position)
  select target_work, (p ->> 'person_id')::uuid, (p ->> 'role')::public.person_role,
         (row_number() over (partition by p ->> 'role' order by n) - 1)::int
  from jsonb_array_elements(coalesce(payload -> 'people', '[]')) with ordinality as t(p, n)
  on conflict do nothing;

  delete from public.work_subjects where work_subjects.work_id = target_work;
  insert into public.work_subjects (work_id, subject_id)
  select distinct target_work, s::uuid
  from jsonb_array_elements_text(coalesce(payload -> 'subject_ids', '[]')) s;

  delete from public.work_institutions where work_institutions.work_id = target_work;
  insert into public.work_institutions (work_id, institution_id, role)
  select distinct target_work, i::uuid, 'editor'
  from jsonb_array_elements_text(coalesce(payload -> 'institution_ids', '[]')) i;

  delete from public.other_names where other_names.work_id = target_work;
  insert into public.other_names (work_id, name, lang)
  select target_work, btrim(n ->> 'name'), (n ->> 'lang')::public.name_lang
  from jsonb_array_elements(coalesce(payload -> 'other_names', '[]')) n
  where btrim(coalesce(n ->> 'name', '')) <> '';

  -- Originals: created or renamed here; their other titles are shared by every edition.
  -- Links are kept or added first and only the dropped ones removed at the end: removing a
  -- link can delete an original no edition uses any more (trigger remove_orphan_original).
  for original, ord in
    select o, n from jsonb_array_elements(coalesce(payload -> 'originals', '[]')) with ordinality as t(o, n)
  loop
    original_id := nullif(original ->> 'id', '')::uuid;
    if original_id is null then
      insert into public.original_works (title) values (btrim(original ->> 'title')) returning id into original_id;
    else
      update public.original_works set title = btrim(original ->> 'title') where id = original_id;
    end if;
    delete from public.other_names where other_names.original_work_id = original_id;
    insert into public.other_names (original_work_id, name, lang)
    select original_id, btrim(n ->> 'name'), (n ->> 'lang')::public.name_lang
    from jsonb_array_elements(coalesce(original -> 'other_names', '[]')) n
    where btrim(coalesce(n ->> 'name', '')) <> '';
    insert into public.work_originals (work_id, original_work_id, position)
    values (target_work, original_id, ord - 1)
    on conflict (work_id, original_work_id) do update set position = excluded.position;
    kept := kept || original_id;
  end loop;

  delete from public.work_originals
  where work_originals.work_id = target_work and not (work_originals.original_work_id = any (kept));

  return saved_public_id;
end;
$$;
