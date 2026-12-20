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
