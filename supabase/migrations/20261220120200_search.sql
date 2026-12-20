-- Search (SPEC section 2): one box over titles, people, originals, subjects, series, publishers,
-- journals, contents, and every other name the teacher has added.
--   * Case, diacritics and macrons do not matter: "kobo" finds "Kōbō", "strain" finds "străin".
--   * Small typos are tolerated through trigram word similarity: "kawabta" finds "Kawabata".
--   * Every word typed must match somewhere.
-- The search text is built on the fly. That is fast enough for thousands of records; if the
-- bibliography ever grows past that, store it in a column kept up to date by triggers.

create function public.normalize_text(value text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(value, '')));
$$;

-- One row per work: everything a visitor can search for, normalized.
create view public.work_search_docs with (security_invoker = true) as
select
  w.id as work_id,
  public.normalize_text(w.title) as title,
  public.normalize_text(concat_ws(' ',
    w.title, w.container_title, w.series, w.publisher, w.contents, w.public_id,
    (select string_agg(concat_ws(' ', p.given_name, p.family_name), ' ')
       from public.work_people wp join public.people p on p.id = wp.person_id
      where wp.work_id = w.id),
    (select string_agg(n.name, ' ')
       from public.work_people wp join public.other_names n on n.person_id = wp.person_id
      where wp.work_id = w.id),
    (select string_agg(i.name, ' ')
       from public.work_institutions wi join public.institutions i on i.id = wi.institution_id
      where wi.work_id = w.id),
    (select string_agg(s.name, ' ')
       from public.work_subjects ws join public.subjects s on s.id = ws.subject_id
      where ws.work_id = w.id),
    (select string_agg(n.name, ' ')
       from public.work_subjects ws join public.other_names n on n.subject_id = ws.subject_id
      where ws.work_id = w.id),
    (select string_agg(o.title, ' ')
       from public.work_originals wo join public.original_works o on o.id = wo.original_work_id
      where wo.work_id = w.id),
    (select string_agg(n.name, ' ')
       from public.other_names n
      where n.work_id = w.id
         or n.original_work_id in (select original_work_id from public.work_originals where work_id = w.id))
  )) as doc
from public.works w;

grant select on public.work_search_docs to anon, authenticated;

-- The other title (English, Japanese script…) that a query matched, when the title itself did not.
-- Lets the results say: Found by its English title "The Master of Go".
create function public.matched_other_name(target uuid, query text)
returns table (name text, lang public.name_lang)
language sql stable set search_path = '' as $$
  select n.name, n.lang
  from public.other_names n
  where (n.work_id = target
         or n.original_work_id in (select original_work_id from public.work_originals where work_id = target))
    and (strpos(public.normalize_text(n.name), public.normalize_text(query)) > 0
         or extensions.word_similarity(public.normalize_text(query), public.normalize_text(n.name)) >= 0.6)
  order by extensions.word_similarity(public.normalize_text(query), public.normalize_text(n.name)) desc
  limit 1;
$$;

-- Every work matching the query and filters, with a relevance score.
-- A null filter means "any". search_works and search_facets both build on this.
create function public.search_matches(
  query text default null,
  types public.work_type[] default null,
  subject_ids uuid[] default null,
  languages text[] default null,
  year_from int default null,
  year_to int default null,
  has_file boolean default false
)
returns table (work_id uuid, score real)
language sql stable set search_path = '' as $$
  with terms as (
    select array_remove(regexp_split_to_array(public.normalize_text(btrim(coalesce(query, ''))), '\s+'), '') as list,
           public.normalize_text(btrim(coalesce(query, ''))) as whole
  )
  select d.work_id,
         (case when t.whole = '' then 0
               else extensions.word_similarity(t.whole, d.doc)
                    + case when strpos(d.title, t.whole) > 0 then 1 else 0 end
          end)::real as score
  from public.work_search_docs d
  join public.works w on w.id = d.work_id
  cross join terms t
  where not exists (
          select 1 from unnest(t.list) term
          where strpos(d.doc, term) = 0
            and extensions.word_similarity(term, d.doc) < 0.6)
    and (types is null or w.type = any (types))
    and (subject_ids is null or exists (
          select 1 from public.work_subjects ws where ws.work_id = w.id and ws.subject_id = any (subject_ids)))
    and (languages is null or w.translated_from = any (languages))
    and (year_from is null or w.year >= year_from)
    and (year_to is null or w.year <= year_to)
    and (not has_file or exists (
          select 1 from public.work_files f where f.work_id = w.id and f.visibility = 'public'));
$$;

-- One page of results. The site then loads the full records for these ids.
create function public.search_works(
  query text default null,
  types public.work_type[] default null,
  subject_ids uuid[] default null,
  languages text[] default null,
  year_from int default null,
  year_to int default null,
  has_file boolean default false,
  sort text default 'relevance',
  page int default 1,
  page_size int default 20
)
returns table (work_id uuid, score real, matched_name text, matched_lang public.name_lang, total_count bigint)
language sql stable set search_path = '' as $$
  select m.work_id, m.score, o.name, o.lang, count(*) over () as total_count
  from public.search_matches(query, types, subject_ids, languages, year_from, year_to, has_file) m
  join public.works w on w.id = m.work_id
  left join lateral (
    select * from public.matched_other_name(m.work_id, query)
    where coalesce(btrim(query), '') <> ''
      and strpos(public.normalize_text(w.title), public.normalize_text(btrim(query))) = 0
  ) o on true
  order by
    case when sort = 'relevance' then m.score end desc nulls last,
    case when sort = 'newest' then w.year end desc nulls last,
    case when sort = 'oldest' then w.year end asc nulls last,
    case when sort = 'title' then public.normalize_text(w.title) end asc,
    w.year desc nulls last,
    w.public_id
  limit least(greatest(page_size, 1), 50)
  offset (greatest(page, 1) - 1) * least(greatest(page_size, 1), 50);
$$;

-- Counts for the filter panel ("Book (207)"). Each facet ignores its own filter, so choosing
-- "Book" still shows how many journal articles there are.
create function public.search_facets(
  query text default null,
  types public.work_type[] default null,
  subject_ids uuid[] default null,
  languages text[] default null,
  year_from int default null,
  year_to int default null,
  has_file boolean default false
)
returns table (facet text, value text, label text, count bigint)
language sql stable set search_path = '' as $$
  select 'type', w.type::text, w.type::text, count(*)
  from public.search_matches(query, null, subject_ids, languages, year_from, year_to, has_file) m
  join public.works w on w.id = m.work_id
  group by w.type
  union all
  select 'subject', s.id::text, s.name, count(*)
  from public.search_matches(query, types, null, languages, year_from, year_to, has_file) m
  join public.work_subjects ws on ws.work_id = m.work_id
  join public.subjects s on s.id = ws.subject_id
  group by s.id, s.name
  union all
  select 'language', w.translated_from, w.translated_from, count(*)
  from public.search_matches(query, types, subject_ids, null, year_from, year_to, has_file) m
  join public.works w on w.id = m.work_id
  where w.translated_from is not null and w.translated_from <> ''
  group by w.translated_from
  union all
  select 'has_file', 'true', 'true', count(*)
  from public.search_matches(query, types, subject_ids, languages, year_from, year_to, false) m
  where exists (select 1 from public.work_files f where f.work_id = m.work_id and f.visibility = 'public')
  union all
  select 'years', min(w.year)::text, max(w.year)::text, count(*)
  from public.search_matches(query, types, subject_ids, languages, null, null, has_file) m
  join public.works w on w.id = m.work_id;
$$;
