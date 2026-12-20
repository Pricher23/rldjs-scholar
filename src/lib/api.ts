// Every read the public pages make. Visitors use the publishable key, so the database's
// access rules already hide what they may not see (the compiler's notes, the review queue,
// files not marked public); nothing here needs to filter for that.

import type { QueryData } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { supabase } from './supabase'
import { ROLE_ORDER, type OtherName, type Person, type Work, type WorkType } from './types'

const PERSON_SELECT =
  'id, family_name, given_name, name_order, birth_year, death_year, dates_note, other_names(name, lang)' as const

const WORK_SELECT = `id, public_id, type, title, year, year_note, edition, volumes, place, publisher, series, series_number,
  pages, container_title, issue, page_range, isbn, issn, translated_from, url, notes, contents,
  work_people(role, position, people(${PERSON_SELECT})),
  work_institutions(role, institutions(id, name)),
  work_subjects(subjects(id, name)),
  work_originals(position, original_works(id, title, other_names(name, lang))),
  other_names(name, lang),
  work_files(id, file_name, mime_type, size_bytes, storage_path, rights_note)` as const

// Never executed: it only gives TypeScript the shape of the rows the selects above return.
const workQuery = () => supabase.from('works').select(WORK_SELECT)
const personQuery = () => supabase.from('people').select(PERSON_SELECT)
type WorkRow = QueryData<ReturnType<typeof workQuery>>[number]
type PersonRow = QueryData<ReturnType<typeof personQuery>>[number]

const opt = <T>(value: T | null): T | undefined => value ?? undefined

function toPerson(r: PersonRow): Person {
  return {
    id: r.id,
    familyName: r.family_name,
    givenName: r.given_name,
    nameOrder: r.name_order,
    birthYear: opt(r.birth_year),
    deathYear: opt(r.death_year),
    datesNote: opt(r.dates_note),
    otherNames: r.other_names,
  }
}

function toWork(r: WorkRow): Work {
  const people = [...r.work_people].sort(
    (a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.position - b.position,
  )
  return {
    id: r.id,
    publicId: r.public_id,
    type: r.type,
    title: r.title,
    otherTitles: r.other_names,
    originals: [...r.work_originals]
      .sort((a, b) => a.position - b.position)
      .flatMap((o) => (o.original_works ? [{ ...o.original_works, otherTitles: o.original_works.other_names }] : [])),
    year: opt(r.year),
    yearNote: opt(r.year_note),
    edition: opt(r.edition),
    volumes: opt(r.volumes),
    place: opt(r.place),
    publisher: opt(r.publisher),
    series: opt(r.series),
    seriesNumber: opt(r.series_number),
    pages: opt(r.pages),
    containerTitle: opt(r.container_title),
    issue: opt(r.issue),
    pageRange: opt(r.page_range),
    isbn: opt(r.isbn),
    issn: opt(r.issn),
    translatedFrom: opt(r.translated_from),
    url: opt(r.url),
    notes: opt(r.notes),
    contents: opt(r.contents),
    people: people.flatMap((wp) => (wp.people ? [{ role: wp.role, person: toPerson(wp.people) }] : [])),
    institutions: r.work_institutions.flatMap((wi) => (wi.institutions ? [{ ...wi.institutions, role: wi.role }] : [])),
    subjects: r.work_subjects
      .flatMap((ws) => (ws.subjects ? [ws.subjects] : []))
      .sort((a, b) => a.name.localeCompare(b.name)),
    files: r.work_files.map((f) => ({
      id: f.id,
      fileName: f.file_name,
      mimeType: f.mime_type,
      sizeBytes: f.size_bytes,
      storagePath: f.storage_path,
      rightsNote: opt(f.rights_note),
    })),
  }
}

/** The database's error with the response's status added (503 = the database is down), for lib/errors.ts. */
export function withStatus(error: object, status?: number) {
  return status && !('status' in error) ? Object.assign(error, { status }) : error
}

/** Raises database errors, so pages can show their error state and a retry button. */
function must<T>(result: { data: T | null; error: { message: string } | null; status?: number }): T {
  if (result.error) throw withStatus(result.error, result.status)
  return result.data as T
}

const byYear = (a: Work, b: Work) => (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title)

async function worksById(ids: string[]): Promise<Work[]> {
  if (ids.length === 0) return []
  const rows = must(await supabase.from('works').select(WORK_SELECT).in('id', ids))
  const works = new Map(rows.map((r) => [r.id, toWork(r)]))
  return ids.flatMap((id) => works.get(id) ?? [])
}

// ── Search ───────────────────────────────────────────────────────────────────

export type Sort = 'relevance' | 'newest' | 'oldest' | 'title'
export const SORTS: Sort[] = ['relevance', 'newest', 'oldest', 'title']
export const PAGE_SIZE = 20

export interface SearchQuery {
  q: string
  types: WorkType[]
  subjects: string[]
  languages: string[]
  yearFrom?: number
  yearTo?: number
  hasFile: boolean
  sort: Sort
  page: number
}

export interface SearchResult {
  work: Work
  /** The title in another language the query matched, when the work's own title did not. */
  matched?: OtherName
}

export interface FacetCount {
  value: string
  label: string
  count: number
}

export interface Facets {
  types: FacetCount[]
  subjects: FacetCount[]
  languages: FacetCount[]
  withFile: number
  firstYear?: number
  lastYear?: number
}

type FacetArgs = Database['public']['Functions']['search_facets']['Args']

/** An empty list means "any", which the database spells as a missing argument. */
function filterArgs(s: Omit<SearchQuery, 'sort' | 'page'>): FacetArgs {
  return {
    query: s.q || undefined,
    types: s.types.length ? s.types : undefined,
    subject_ids: s.subjects.length ? s.subjects : undefined,
    languages: s.languages.length ? s.languages : undefined,
    year_from: s.yearFrom,
    year_to: s.yearTo,
    has_file: s.hasFile,
  }
}

export async function searchWorks(s: SearchQuery): Promise<{ total: number; results: SearchResult[] }> {
  const rows = must(
    await supabase.rpc('search_works', { ...filterArgs(s), sort: s.sort, page: s.page, page_size: PAGE_SIZE }),
  )
  const works = await worksById(rows.map((r) => r.work_id))
  const matched = new Map(rows.map((r) => [r.work_id, r.matched_name ? { name: r.matched_name, lang: r.matched_lang } : undefined]))
  return {
    total: Number(rows[0]?.total_count ?? 0),
    results: works.map((work) => ({ work, matched: matched.get(work.id) })),
  }
}

export async function searchFacets(s: Omit<SearchQuery, 'sort' | 'page'>): Promise<Facets> {
  const rows = must(await supabase.rpc('search_facets', filterArgs(s)))
  const list = (facet: string) =>
    rows
      .filter((r) => r.facet === facet)
      .map((r) => ({ value: r.value, label: r.label, count: Number(r.count) }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  const years = rows.find((r) => r.facet === 'years')
  return {
    types: list('type'),
    subjects: list('subject'),
    languages: list('language'),
    withFile: Number(rows.find((r) => r.facet === 'has_file')?.count ?? 0),
    firstYear: years?.value ? Number(years.value) : undefined,
    lastYear: years?.label ? Number(years.label) : undefined,
  }
}

// ── Records ──────────────────────────────────────────────────────────────────

export async function getWork(publicId: string): Promise<Work | null> {
  const row = must(await supabase.from('works').select(WORK_SELECT).eq('public_id', publicId).maybeSingle())
  return row ? toWork(row) : null
}

/** Other Romanian editions of the same Japanese original(s). */
export async function getOtherEditions(work: Work): Promise<Work[]> {
  if (work.originals.length === 0) return []
  const links = must(
    await supabase
      .from('work_originals')
      .select('work_id')
      .in('original_work_id', work.originals.map((o) => o.id))
      .neq('work_id', work.id),
  )
  return (await worksById([...new Set(links.map((l) => l.work_id))])).sort(byYear)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function getPerson(id: string): Promise<{ person: Person; works: { role: Work['people'][number]['role']; work: Work }[] } | null> {
  if (!UUID.test(id)) return null
  const row = must(await supabase.from('people').select(PERSON_SELECT).eq('id', id).maybeSingle())
  if (!row) return null
  const links = must(await supabase.from('work_people').select('work_id, role').eq('person_id', id))
  const works = new Map((await worksById([...new Set(links.map((l) => l.work_id))])).map((w) => [w.id, w]))
  return {
    person: toPerson(row),
    works: links
      .flatMap((l) => {
        const work = works.get(l.work_id)
        return work ? [{ role: l.role, work }] : []
      })
      .sort((a, b) => byYear(a.work, b.work)),
  }
}

// ── Texts the teacher writes, and files ──────────────────────────────────────

export type SettingKey = 'about' | 'how_to_get_a_copy' | 'contact_email'
export type Settings = Record<SettingKey, { en: string; ro: string }>

let settings: Promise<Settings> | undefined

async function loadSettings(): Promise<Settings> {
  const rows = must(await supabase.from('site_settings').select('key, value_en, value_ro'))
  const map = new Map(rows.map((r) => [r.key, { en: r.value_en, ro: r.value_ro }]))
  const get = (key: SettingKey) => map.get(key) ?? { en: '', ro: '' }
  return { about: get('about'), how_to_get_a_copy: get('how_to_get_a_copy'), contact_email: get('contact_email') }
}

/** Loaded once per visit. An empty text means the page shows its default, or nothing. */
export function getSettings(): Promise<Settings> {
  if (!settings) {
    settings = loadSettings()
    settings.catch(() => (settings = undefined)) // a failed load is tried again next time
  }
  return settings
}

/** After the teacher edits the texts, the next read loads them fresh. */
export function clearSettingsCache() {
  settings = undefined
}

/** Short-lived links to a work's files. The bucket is private; only files marked public can be signed. */
export async function getFileLinks(work: Work): Promise<Map<string, string>> {
  if (work.files.length === 0) return new Map()
  const { data, error } = await supabase.storage
    .from('work-files')
    .createSignedUrls(work.files.map((f) => f.storagePath), 60 * 60)
  if (error) throw error
  return new Map(data.flatMap((d) => (d.signedUrl && d.path ? [[d.path, d.signedUrl] as const] : [])))
}
