-- What the admin area writes. Each function runs as the signed-in user (security invoker), so the
-- access rules still apply, and checks for the admin role itself to give a clear message.
-- Each is one transaction: a record is saved whole or not at all.

create function public.require_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not public.has_role('admin') then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
end;
$$;

-- ── Saving a work ────────────────────────────────────────────────────────────
-- payload: {
--   id:        uuid, or null for a new work
--   work:      { type, title, year, year_note, edition, volumes, place, publisher, series, series_number,
--                pages, container_title, issue, page_range, isbn, issn, translated_from, url, notes, contents }
--   comments:  the compiler's private notes
--   people:    [{ person_id, role }]            in display order
--   institution_ids, subject_ids: [uuid]
--   originals: [{ id or null, title, other_names: [{ name, lang }] }]   in display order
--   other_names: [{ name, lang }]               titles of the work itself in other languages
-- }
-- Returns the work's public id (RLDJS-0042).

create function public.save_work(payload jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  w jsonb := payload -> 'work';
  target_work uuid := nullif(payload ->> 'id', '')::uuid;
  saved_public_id text;
  original jsonb;
  original_id uuid;
  ord bigint;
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
  delete from public.work_originals where work_originals.work_id = target_work;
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
    on conflict do nothing;
  end loop;

  -- An original no edition links to any more is removed.
  delete from public.original_works o
  where not exists (select 1 from public.work_originals wo where wo.original_work_id = o.id);

  return saved_public_id;
end;
$$;

-- ── Open questions ───────────────────────────────────────────────────────────

create function public.refresh_needs_review(target uuid) returns void
language sql set search_path = '' as $$
  update public.works
  set needs_review = exists (select 1 from public.review_items r where r.work_id = target and r.status = 'open')
  where id = target;
$$;

-- Fields a question can be answered for directly. Other questions (people, names) are settled by
-- editing the record, then closed with close_question.
create function public.answer_question(item uuid, answer text) returns void
language plpgsql set search_path = '' as $$
declare
  r public.review_items;
  col text;
begin
  perform public.require_admin();
  select * into r from public.review_items where id = item for update;
  if not found or r.status <> 'open' then
    raise exception 'This question has already been closed.' using errcode = 'P0002';
  end if;
  col := split_part(r.field, '.', 2);
  if split_part(r.field, '.', 1) <> 'works'
     or col not in ('year', 'publisher', 'place', 'pages', 'page_range', 'isbn', 'issn', 'translated_from', 'edition', 'series') then
    raise exception 'This question is answered by editing the record.' using errcode = '22023';
  end if;
  if btrim(coalesce(answer, '')) = '' then
    raise exception 'Write an answer first.' using errcode = '22023';
  end if;

  if col = 'year' then
    if btrim(answer) !~ '^\d{3,4}$' then
      raise exception 'A year is written with digits only, for example 1975.' using errcode = '22023';
    end if;
    update public.works set year = btrim(answer)::int, year_note = null where id = r.work_id;
  else
    execute format('update public.works set %I = $1 where id = $2', col) using btrim(answer), r.work_id;
  end if;

  update public.review_items
  set status = 'accepted', suggested_value = btrim(answer), resolved_at = now(), resolved_by = (select auth.uid())
  where id = item;
  perform public.refresh_needs_review(r.work_id);
end;
$$;

-- outcome: 'edited' (fixed in the record) or 'rejected' (nobody knows; leave it empty).
create function public.close_question(item uuid, outcome public.review_status) returns void
language plpgsql set search_path = '' as $$
declare
  target uuid;
begin
  perform public.require_admin();
  if outcome not in ('edited', 'rejected') then
    raise exception 'A question is closed as edited or rejected.' using errcode = '22023';
  end if;
  update public.review_items
  set status = outcome, resolved_at = now(), resolved_by = (select auth.uid())
  where id = item and status = 'open'
  returning work_id into target;
  if not found then
    raise exception 'This question has already been closed.' using errcode = 'P0002';
  end if;
  if target is not null then
    perform public.refresh_needs_review(target);
  end if;
end;
$$;

-- ── Merging two people ───────────────────────────────────────────────────────
-- Moves everything of `remove` to `keep` (works, other names, questions, missing dates),
-- then deletes `remove`.

create function public.merge_people(keep uuid, remove uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform public.require_admin();
  if keep = remove then
    raise exception 'Choose two different people.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.people where id = keep) or not exists (select 1 from public.people where id = remove) then
    raise exception 'One of these people no longer exists.' using errcode = 'P0002';
  end if;

  insert into public.work_people (work_id, person_id, role, position)
  select work_id, keep, role, position from public.work_people where person_id = remove
  on conflict do nothing;
  delete from public.work_people where person_id = remove;
  update public.other_names set person_id = keep where person_id = remove;
  update public.review_items set person_id = keep where person_id = remove;
  update public.people k set
    birth_year = coalesce(k.birth_year, r.birth_year),
    death_year = coalesce(k.death_year, r.death_year),
    dates_note = coalesce(k.dates_note, r.dates_note)
  from public.people r
  where k.id = keep and r.id = remove;
  delete from public.people where id = remove;
end;
$$;

-- Visitors have no use for these; signed-in users reach them, and require_admin() decides.
revoke execute on function
  public.require_admin(), public.save_work(jsonb), public.refresh_needs_review(uuid),
  public.answer_question(uuid, text), public.close_question(uuid, public.review_status),
  public.merge_people(uuid, uuid)
from public, anon;
grant execute on function
  public.require_admin(), public.save_work(jsonb), public.refresh_needs_review(uuid),
  public.answer_question(uuid, text), public.close_question(uuid, public.review_status),
  public.merge_people(uuid, uuid)
to authenticated;
