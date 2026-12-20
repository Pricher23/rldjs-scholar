// Runs every migration in an in-memory Postgres (PGlite) and checks the access rules and search.
//
//   npm run test:db
//
// PGlite has no Supabase login or storage, so the few pieces the migrations need are stubbed
// below, the way Supabase sets them up. If data/out/ exists (the cleaned spreadsheet, kept out
// of git), the search checks also run against the real records.

import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { unaccent } from '@electric-sql/pglite/contrib/unaccent'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const migrationsDir = join(root, 'supabase', 'migrations')

const ADMIN = '00000000-0000-0000-0000-00000000000a'
const READER = '00000000-0000-0000-0000-00000000000b'

const SUPABASE_STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  insert into auth.users values ('${ADMIN}'), ('${READER}');
`

const FIXTURE = `
  grant usage on schema extensions to anon, authenticated;
  insert into public.user_roles values ('${ADMIN}', 'admin');

  insert into public.works (id, public_id, type, title, year, publisher) values
    ('10000000-0000-0000-0000-000000000001', 'RLDJS-0001', 'book', 'Chip străin', 1990, 'Univers'),
    ('10000000-0000-0000-0000-000000000002', 'RLDJS-0002', 'book', 'Maestrul de go', 2007, 'Humanitas Fiction'),
    ('10000000-0000-0000-0000-000000000003', 'RLDJS-0003', 'journal_article', 'Însemnări de căpătâi', 1977, null);
  select setval('public.work_public_id_seq', 3);

  insert into public.people (id, family_name, given_name, name_order) values
    ('20000000-0000-0000-0000-000000000001', 'Abe', 'Kōbō', 'family_first'),
    ('20000000-0000-0000-0000-000000000002', 'Kawabata', 'Yasunari', 'family_first'),
    ('20000000-0000-0000-0000-000000000003', 'Hondru', 'Angela', 'given_first');
  insert into public.work_people values
    ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'author', 0),
    ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003', 'translator', 0),
    ('10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'author', 0);

  insert into public.original_works (id, title) values ('30000000-0000-0000-0000-000000000001', 'Meijin');
  insert into public.work_originals values ('10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 0);
  insert into public.other_names (original_work_id, name, lang) values
    ('30000000-0000-0000-0000-000000000001', 'The Master of Go', 'en'),
    ('30000000-0000-0000-0000-000000000001', '名人', 'ja');

  insert into public.subjects (id, name) values ('40000000-0000-0000-0000-000000000001', 'Prose (contemporary)');
  insert into public.work_subjects values
    ('10000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001'),
    ('10000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001');

  insert into public.works_internal values ('10000000-0000-0000-0000-000000000001', 'Translation from English?');
  insert into public.review_items (work_id, kind, field) values ('10000000-0000-0000-0000-000000000001', 'other', 'works.title');

  insert into public.work_files (id, work_id, storage_path, file_name, mime_type, size_bytes, visibility) values
    ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'public.pdf', 'public.pdf', 'application/pdf', 1000, 'public'),
    ('50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'private.pdf', 'private.pdf', 'application/pdf', 1000, 'admin');
  insert into storage.objects (bucket_id, name) values ('work-files', 'public.pdf'), ('work-files', 'private.pdf');
`

// ── A tiny test runner ───────────────────────────────────────────────────────

let failures = 0
let passes = 0

function check(name, ok, detail = '') {
  if (ok) {
    passes++
    console.log(`  ok    ${name}`)
  } else {
    failures++
    console.log(`  FAIL  ${name}${detail ? `\n        ${detail}` : ''}`)
  }
}

/** Runs sql as a visitor, a signed-in reader or an admin, inside a transaction that is rolled back. */
async function as(db, who, sql, params = []) {
  const role = who === 'anon' ? 'anon' : 'authenticated'
  const sub = who === 'admin' ? ADMIN : who === 'reader' ? READER : ''
  await db.exec(`begin; set local role ${role}; select set_config('request.jwt.claim.sub', '${sub}', true);`)
  try {
    const result = await db.query(sql, params)
    return { rows: result.rows, affected: result.affectedRows ?? 0 }
  } catch (error) {
    return { error: error.message }
  } finally {
    await db.exec('rollback;')
  }
}

const denied = (r) => Boolean(r.error)

// ── Setup ────────────────────────────────────────────────────────────────────

const db = new PGlite({ extensions: { pg_trgm, unaccent } })
await db.exec(SUPABASE_STUBS)
for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
  try {
    await db.exec(readFileSync(join(migrationsDir, file), 'utf8'))
  } catch (error) {
    console.error(`Migration ${file} failed: ${error.message}`)
    process.exit(1)
  }
}
console.log('Migrations applied.')
await db.exec(FIXTURE)

// ── Visitors ─────────────────────────────────────────────────────────────────

console.log('\nVisitors (not signed in)')
check('can read works', (await as(db, 'anon', 'select * from works')).rows?.length === 3)
check('can read people, subjects, originals and other names',
  (await as(db, 'anon', 'select (select count(*) from people) + (select count(*) from subjects) + (select count(*) from original_works) + (select count(*) from other_names) as n')).rows?.[0].n == 7)
check('cannot read the compiler\'s notes', denied(await as(db, 'anon', 'select * from works_internal')))
check('cannot read the review queue', denied(await as(db, 'anon', 'select * from review_items')))
check('cannot read who is an admin', denied(await as(db, 'anon', 'select * from user_roles')))
{
  const files = await as(db, 'anon', 'select file_name from work_files')
  check('see only public file records', files.rows?.length === 1 && files.rows[0].file_name === 'public.pdf', JSON.stringify(files))
  const objects = await as(db, 'anon', "select name from storage.objects where bucket_id = 'work-files'")
  check('can open only public stored files', objects.rows?.length === 1 && objects.rows[0].name === 'public.pdf', JSON.stringify(objects))
}
check('cannot add a work', denied(await as(db, 'anon', "insert into works (type, title) values ('book', 'x')")))
check('cannot change a work', denied(await as(db, 'anon', "update works set title = 'x'")))
check('cannot delete a work', denied(await as(db, 'anon', 'delete from works')))
check('cannot change site settings', denied(await as(db, 'anon', "update site_settings set value_en = 'x'")))
check('cannot make themselves admin', denied(await as(db, 'anon', `insert into user_roles values ('${READER}', 'admin')`)))
check('cannot upload files', denied(await as(db, 'anon', "insert into storage.objects (bucket_id, name) values ('work-files', 'x.pdf')")))

// ── Signed in, but not an admin ──────────────────────────────────────────────

console.log('\nSigned-in users who are not admins')
check('cannot add a work', denied(await as(db, 'reader', "insert into works (type, title) values ('book', 'x')")))
check('change nothing when updating works', (await as(db, 'reader', "update works set title = 'x'")).affected === 0)
check('delete nothing', (await as(db, 'reader', 'delete from works')).affected === 0)
check('see no compiler\'s notes', (await as(db, 'reader', 'select * from works_internal')).rows?.length === 0)
check('see no review items', (await as(db, 'reader', 'select * from review_items')).rows?.length === 0)
check('see only public file records', (await as(db, 'reader', 'select * from work_files')).rows?.length === 1)
check('cannot make themselves admin', denied(await as(db, 'reader', `insert into user_roles values ('${READER}', 'admin')`)))
check('cannot upload files', denied(await as(db, 'reader', "insert into storage.objects (bucket_id, name) values ('work-files', 'x.pdf')")))

// ── Admins ───────────────────────────────────────────────────────────────────

console.log('\nAdmins')
{
  const added = await as(db, 'admin', "insert into works (type, title) values ('book', 'Carte nouă') returning public_id")
  // Ids are never reused, so an earlier failed insert may leave a gap: RLDJS-0004 or later.
  const number = Number(added.rows?.[0]?.public_id?.slice(6))
  check('can add a work, which gets a new public id', number > 3, JSON.stringify(added))
}
check('can change a work', (await as(db, 'admin', "update works set title = 'x' where public_id = 'RLDJS-0001'")).affected === 1)
check('can read the compiler\'s notes', (await as(db, 'admin', 'select * from works_internal')).rows?.length === 1)
check('can read the review queue', (await as(db, 'admin', 'select * from review_items')).rows?.length === 1)
check('see every file record', (await as(db, 'admin', 'select * from work_files')).rows?.length === 2)
check('can open every stored file', (await as(db, 'admin', "select * from storage.objects where bucket_id = 'work-files'")).rows?.length === 2)
check('can upload files', !denied(await as(db, 'admin', "insert into storage.objects (bucket_id, name) values ('work-files', 'x.pdf')")))
check('cannot hand out admin rights from the site', denied(await as(db, 'admin', `insert into user_roles values ('${READER}', 'admin')`)))
check('cannot give a file an unsupported type',
  denied(await as(db, 'admin', "insert into work_files (work_id, storage_path, file_name, mime_type, size_bytes) values ('10000000-0000-0000-0000-000000000001', 'a.exe', 'a.exe', 'application/x-msdownload', 10)")))

// ── Admin functions ──────────────────────────────────────────────────────────

console.log('\nSaving works, questions and merging people')
const payload = (extra = {}) => JSON.stringify({
  id: null,
  work: { type: 'book', title: '  Carte nouă ', year: '2001', volumes: '', place: 'Iași' },
  comments: 'private',
  people: [
    { person_id: '20000000-0000-0000-0000-000000000003', role: 'translator' },
    { person_id: '20000000-0000-0000-0000-000000000001', role: 'author' },
    { person_id: '20000000-0000-0000-0000-000000000002', role: 'author' },
  ],
  subject_ids: ['40000000-0000-0000-0000-000000000001'],
  originals: [
    { id: '30000000-0000-0000-0000-000000000001', title: 'Meijin', other_names: [{ name: 'The Master of Go', lang: 'en' }] },
    { id: null, title: 'Suna no onna', other_names: [{ name: 'The Woman in the Dunes', lang: 'en' }, { name: '', lang: 'ja' }] },
  ],
  other_names: [{ name: 'A new book', lang: 'en' }],
  ...extra,
})
check('visitors cannot save a work', denied(await as(db, 'anon', 'select save_work($1::jsonb)', [payload()])))
{
  const r = await as(db, 'reader', 'select save_work($1::jsonb)', [payload()])
  check('signed-in non-admins cannot save a work', denied(r) && /Only admins/.test(r.error), r.error)
}
{
  // Several statements in one transaction, as the admin.
  await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claim.sub', '${ADMIN}', true);`)
  try {
    const id = (await db.query('select save_work($1::jsonb) as id', [payload()])).rows[0].id
    const w = (await db.query('select * from works where public_id = $1', [id])).rows[0]
    check('admins can add a work, which gets a public id', /^RLDJS-\d{4}$/.test(id) && w.title === 'Carte nouă' && w.year === 2001 && w.volumes === null)
    const people = (await db.query('select role, position, person_id from work_people where work_id = $1 order by role, position', [w.id])).rows
    check('people are saved in order within each role',
      people.length === 3 && people[0].role === 'author' && people[0].position === 0 && people[1].position === 1 && people[2].role === 'translator' && people[2].position === 0,
      JSON.stringify(people))
    const originals = (await db.query('select o.title, wo.position from work_originals wo join original_works o on o.id = wo.original_work_id where wo.work_id = $1 order by wo.position', [w.id])).rows
    check('a new original is created and linked', originals.length === 2 && originals[1].title === 'Suna no onna')
    const dunes = (await db.query("select count(*)::int as n from other_names where name = 'The Woman in the Dunes'")).rows[0].n
    const blank = (await db.query("select count(*)::int as n from other_names where name = ''")).rows[0].n
    check('other titles are saved, empty ones skipped', dunes === 1 && blank === 0)
    check('the private notes are saved', (await db.query('select comments from works_internal where work_id = $1', [w.id])).rows[0]?.comments === 'private')

    // Edit it: drop the new original, change the title, remove a person.
    await db.query('select save_work($1::jsonb)', [payload({
      id: w.id,
      work: { type: 'book', title: 'Carte schimbată', year: '' },
      people: [{ person_id: '20000000-0000-0000-0000-000000000001', role: 'author' }],
      originals: [{ id: '30000000-0000-0000-0000-000000000001', title: 'Meijin', other_names: [{ name: 'The Master of Go', lang: 'en' }, { name: '名人', lang: 'ja' }] }],
    })])
    const edited = (await db.query('select title, year, public_id from works where id = $1', [w.id])).rows[0]
    check('saving again updates the same record', edited.title === 'Carte schimbată' && edited.year === null && edited.public_id === id)
    check('removed people are unlinked', (await db.query('select count(*)::int as n from work_people where work_id = $1', [w.id])).rows[0].n === 1)
    check('an original no edition uses any more is removed', (await db.query("select count(*)::int as n from original_works where title = 'Suna no onna'")).rows[0].n === 0)
    // Save again, keeping an original that only this work uses.
    const only = (await db.query("select o.id from work_originals wo join original_works o on o.id = wo.original_work_id where wo.work_id = $1", [w.id])).rows[0].id
    await db.query('select save_work($1::jsonb)', [payload({
      id: w.id,
      work: { type: 'book', title: 'Carte schimbată' },
      people: [],
      originals: [{ id: only, title: 'Meijin', other_names: [{ name: 'The Master of Go', lang: 'en' }, { name: '名人', lang: 'ja' }] }],
    })])
    check('saving again keeps an original only this work uses', (await db.query('select count(*)::int as n from work_originals where work_id = $1 and original_work_id = $2', [w.id, only])).rows[0].n === 1)
    await db.query("insert into original_works (id, title) values ('30000000-0000-0000-0000-0000000000ff', 'Solo')")
    await db.query("insert into work_originals values ($1, '30000000-0000-0000-0000-0000000000ff', 1)", [w.id])
    await db.query('select save_work($1::jsonb)', [payload({
      id: w.id, work: { type: 'book', title: 'Carte schimbată' }, people: [],
      originals: [{ id: '30000000-0000-0000-0000-0000000000ff', title: 'Solo', other_names: [{ name: 'Alone', lang: 'en' }] }],
    })])
    check("…and its other titles", (await db.query("select count(*)::int as n from other_names where original_work_id = '30000000-0000-0000-0000-0000000000ff'")).rows[0].n === 1)
    check("an original's other titles are shared by every edition",
      (await db.query("select count(*)::int as n from other_names where original_work_id = '30000000-0000-0000-0000-000000000001'")).rows[0].n === 2)
  } catch (error) {
    check('saving works as admin', false, error.message)
  } finally {
    await db.exec('rollback;')
  }
}
{
  const left = await as(db, 'admin', `with gone as (delete from works where id = '10000000-0000-0000-0000-000000000002' returning id)
    select (select count(*)::int from gone) as deleted`)
  await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claim.sub', '${ADMIN}', true);`)
  let n = -1
  try {
    await db.query("delete from works where id = '10000000-0000-0000-0000-000000000002'")
    n = (await db.query("select count(*)::int as n from original_works where id = '30000000-0000-0000-0000-000000000001'")).rows[0].n
  } finally {
    await db.exec('rollback;')
  }
  check('deleting a work removes an original no other edition uses', left.rows?.[0]?.deleted === 1 && n === 0, `${JSON.stringify(left)} ${n}`)
}
{
  const r = await as(db, 'admin', 'select save_work($1::jsonb)', [payload({ work: { type: 'book', title: 'x', year: '99999' } })])
  check('an impossible year is refused, and nothing is saved', denied(r))
  const bad = await as(db, 'admin', 'select save_work($1::jsonb)', [payload({ work: { type: 'book', title: 'x', url: 'javascript:alert(1)' } })])
  check('a link that is not http(s) is refused', denied(bad))
}
{
  await db.exec(`insert into review_items (id, work_id, kind, field, current_value) values
    ('60000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003', 'unknown_value', 'works.year', '???'),
    ('60000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003', 'unknown_value', 'works.publisher', '???'),
    ('60000000-0000-0000-0000-000000000003', null, 'name_merge', 'people', 'x');
    update works set needs_review = true, year = null, year_note = '[19--]' where id = '10000000-0000-0000-0000-000000000003';`)
  check('visitors cannot answer questions', denied(await as(db, 'anon', "select answer_question('60000000-0000-0000-0000-000000000001', '1977')")))
  check('non-admins cannot answer questions', denied(await as(db, 'reader', "select answer_question('60000000-0000-0000-0000-000000000001', '1977')")))
  const notYear = await as(db, 'admin', "select answer_question('60000000-0000-0000-0000-000000000001', 'about 1977')")
  check('a year answer must be a year', denied(notYear) && /digits/.test(notYear.error), notYear.error)
  check('a people question is not answered directly', denied(await as(db, 'admin', "select answer_question('60000000-0000-0000-0000-000000000003', 'x')")))

  await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claim.sub', '${ADMIN}', true);`)
  try {
    await db.query("select answer_question('60000000-0000-0000-0000-000000000001', ' 1977 ')")
    const w = (await db.query("select year, year_note, needs_review from works where id = '10000000-0000-0000-0000-000000000003'")).rows[0]
    check('answering a year fills it in and clears the note', w.year === 1977 && w.year_note === null)
    check('the work still needs review while a question is open', w.needs_review === true)
    await db.query("select close_question('60000000-0000-0000-0000-000000000002', 'rejected')")
    check('closing the last question clears needs review',
      (await db.query("select needs_review from works where id = '10000000-0000-0000-0000-000000000003'")).rows[0].needs_review === false)
    const statuses = (await db.query("select status, resolved_by from review_items where work_id = '10000000-0000-0000-0000-000000000003' order by field desc")).rows
    check('each question records who closed it and how', statuses[0].status === 'accepted' && statuses[1].status === 'rejected' && statuses[0].resolved_by === ADMIN, JSON.stringify(statuses))
    let twice = ''
    try { await db.query("select close_question('60000000-0000-0000-0000-000000000002', 'edited')") } catch (e) { twice = e.message }
    check('a closed question cannot be closed again', /already been closed/.test(twice), twice)
  } catch (error) {
    check('answering questions as admin', false, error.message)
  } finally {
    await db.exec('rollback;')
  }
  // Put the sample record back as the search checks below expect it.
  await db.exec(`delete from review_items where id::text like '60000000-%';
    update works set year = 1977, year_note = null, needs_review = false where id = '10000000-0000-0000-0000-000000000003';`)
}
{
  check('non-admins cannot merge people', denied(await as(db, 'reader', "select merge_people('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002')")))
  await db.exec(`begin; set local role authenticated; select set_config('request.jwt.claim.sub', '${ADMIN}', true);`)
  try {
    await db.query("update people set birth_year = 1899 where id = '20000000-0000-0000-0000-000000000002'")
    await db.query("insert into other_names (person_id, name, lang) values ('20000000-0000-0000-0000-000000000002', '川端康成', 'ja')")
    await db.query("select merge_people('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002')")
    const kept = (await db.query("select birth_year from people where id = '20000000-0000-0000-0000-000000000001'")).rows[0]
    const works = (await db.query("select count(*)::int as n from work_people where person_id = '20000000-0000-0000-0000-000000000001'")).rows[0].n
    const gone = (await db.query("select count(*)::int as n from people where id = '20000000-0000-0000-0000-000000000002'")).rows[0].n
    const names = (await db.query("select count(*)::int as n from other_names where person_id = '20000000-0000-0000-0000-000000000001'")).rows[0].n
    check('merging moves works, names and dates, then removes the other person', works === 2 && gone === 0 && kept.birth_year === 1899 && names === 1)
  } catch (error) {
    check('merging people as admin', false, error.message)
  } finally {
    await db.exec('rollback;')
  }
}

// ── Search ───────────────────────────────────────────────────────────────────

const search = async (query, extra = '') =>
  (await as(db, 'anon', `select w.title, s.matched_name, s.matched_lang, s.total_count from search_works(query => $1 ${extra}) s join works w on w.id = s.work_id`, [query])).rows ?? []

console.log('\nSearch')
check('ignores macrons: "kobo" finds Abe Kōbō', (await search('kobo')).some((r) => r.title === 'Chip străin'))
check('ignores diacritics: "strain" finds "Chip străin"', (await search('strain')).some((r) => r.title === 'Chip străin'))
check('ignores case and diacritics in titles: "INSEMNARI" finds "Însemnări de căpătâi"', (await search('INSEMNARI')).length === 1)
check('tolerates a typo: "kawabta" finds Kawabata', (await search('kawabta')).some((r) => r.title === 'Maestrul de go'))
{
  const r = await search('the master of go')
  check('finds a work by its English title', r.length === 1 && r[0].title === 'Maestrul de go', JSON.stringify(r))
  check('says which other title matched', r[0]?.matched_name === 'The Master of Go' && r[0]?.matched_lang === 'en')
}
check('finds a work by its Japanese script title', (await search('名人')).some((r) => r.title === 'Maestrul de go'))
check('finds a work by its translator', (await search('hondru')).some((r) => r.title === 'Chip străin'))
check('needs every word to match', (await search('kawabata strain')).length === 0)
check('lists everything for an empty query', (await search('')).length === 3)
check('filters by type', (await search('', ", types => array['journal_article']::work_type[]")).length === 1)
check('filters by year', (await search('', ', year_from => 2000')).length === 1)
check('filters to works with a public file', (await search('', ', has_file => true')).length === 1)
{
  const sorted = (await search('', ", sort => 'oldest'")).map((r) => r.title)
  check('sorts oldest first', sorted[0] === 'Însemnări de căpătâi' && sorted[2] === 'Maestrul de go', sorted.join(' | '))
}
check('treats wildcard characters as text', (await search('%')).length === 0)
{
  const facets = (await as(db, 'anon', "select * from search_facets(types => array['book']::work_type[])")).rows ?? []
  const types = Object.fromEntries(facets.filter((f) => f.facet === 'type').map((f) => [f.value, Number(f.count)]))
  check('counts each type even while one type is chosen', types.book === 2 && types.journal_article === 1, JSON.stringify(types))
  const subject = facets.find((f) => f.facet === 'subject')
  check('counts subjects within the chosen type', subject && Number(subject.count) === 2)
}

// ── Real records, when the cleaned spreadsheet is present ────────────────────

const out = join(root, 'data', 'out')
if (existsSync(join(out, 'works.csv'))) {
  console.log('\nSearch over the real records (data/out)')
  const real = new PGlite({ extensions: { pg_trgm, unaccent } })
  await real.exec(SUPABASE_STUBS)
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    await real.exec(readFileSync(join(migrationsDir, file), 'utf8'))
  }
  await real.exec('grant usage on schema extensions to anon, authenticated;')
  const { loadCsv } = await import('./load-csv.mjs')
  await loadCsv(real, out)
  const count = async (q) => Number((await as(real, 'anon', 'select count(*) as n from search_works(query => $1, page_size => 50)', [q])).rows?.[0]?.n ?? -1)
  const total = async (q) => Number((await as(real, 'anon', 'select max(total_count) as n from search_works(query => $1)', [q])).rows?.[0]?.n ?? 0)
  check('all 300 works are listed', (await total('')) === 300)
  check('"kawabata" finds his works', (await total('kawabata')) >= 18)
  check('"murakami" finds Haruki and Ryū', (await total('murakami')) >= 24)
  check('"polirom" finds works from Polirom', (await total('polirom')) >= 40)
  check('"meridiane" finds a series', (await total('meridiane')) >= 2)
  check('a nonsense query finds nothing', (await count('qqqzzz')) === 0)
  const titles = async (q) => (await as(real, 'anon', 'select w.title, s.matched_name from search_works(query => $1) s join works w on w.id = s.work_id', [q])).rows ?? []
  check('"tara zapezilor" finds the restored "Țara zăpezilor"', (await titles('tara zapezilor')).some((r) => r.title.startsWith('Țara zăpezilor')))
  const english = await titles('traditional japanese civilization')
  check('an English title from the comments finds its work', english.length >= 1 && english[0].matched_name === 'Traditional Japanese Civilization', JSON.stringify(english))
}

console.log(`\n${passes} passed, ${failures} failed`)
process.exit(failures ? 1 : 0)
