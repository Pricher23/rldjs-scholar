// Every read and write of the admin area. The database's access rules check the admin role on each
// call; the functions save_work, answer_question, close_question and merge_people are in
// supabase/migrations/20261220130000_admin_functions.sql.

import { clearSettingsCache, getWork, withStatus, type SettingKey } from '../lib/api'
import type { Json } from '../lib/database.types'
import { Problem } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { NameLang, NameOrder, OtherName, Role, Work, WorkFile, WorkType } from '../lib/types'

/** The data of a successful response (for maybeSingle that may be null); a failed one throws. */
type Ok<R> = R extends { error: null; data: infer D } ? D : never
function must<R extends { data: unknown; error: { message: string } | null; status?: number }>(result: R): Ok<R> {
  // The error itself is thrown, with the response's status: lib/errors.ts reads both.
  if (result.error) throw withStatus(result.error, result.status)
  return result.data as Ok<R>
}

/** For a change that must touch a row: none means the row is gone, or the access rules refused it. */
function mustChange<R extends { data: unknown[] | null; error: { message: string } | null }>(result: R) {
  const rows = must(result) as unknown[] | null
  if (!rows?.length) throw new Problem('notSaved')
}

// ── Lists for the pickers ────────────────────────────────────────────────────

export interface PersonItem {
  id: string
  familyName: string
  givenName: string
  nameOrder: NameOrder
  birthYear?: number
  deathYear?: number
}
export interface OriginalItem {
  id: string
  title: string
  otherNames: OtherName[]
}
export interface EditorLists {
  people: PersonItem[]
  subjects: { id: string; name: string }[]
  institutions: { id: string; name: string }[]
  originals: OriginalItem[]
}

export async function loadEditorLists(): Promise<EditorLists> {
  const [people, subjects, institutions, originals] = await Promise.all([
    supabase.from('people').select('id, family_name, given_name, name_order, birth_year, death_year').order('family_name'),
    supabase.from('subjects').select('id, name').order('name'),
    supabase.from('institutions').select('id, name').order('name'),
    supabase.from('original_works').select('id, title, other_names(name, lang)').order('title'),
  ])
  return {
    people: must(people).map((p) => ({
      id: p.id,
      familyName: p.family_name,
      givenName: p.given_name,
      nameOrder: p.name_order,
      birthYear: p.birth_year ?? undefined,
      deathYear: p.death_year ?? undefined,
    })),
    subjects: must(subjects),
    institutions: must(institutions),
    originals: must(originals).map((o) => ({ id: o.id, title: o.title, otherNames: o.other_names })),
  }
}

export async function createPerson(p: { familyName: string; givenName: string; nameOrder: NameOrder }): Promise<PersonItem> {
  const row = must(
    await supabase
      .from('people')
      .insert({ family_name: p.familyName.trim(), given_name: p.givenName.trim(), name_order: p.nameOrder })
      .select('id')
      .single(),
  )
  return { id: row.id, ...p, familyName: p.familyName.trim(), givenName: p.givenName.trim() }
}

export async function createSubject(name: string) {
  return must(await supabase.from('subjects').insert({ name: name.trim() }).select('id, name').single())
}

export async function createInstitution(name: string) {
  return must(await supabase.from('institutions').insert({ name: name.trim() }).select('id, name').single())
}

// ── Works ────────────────────────────────────────────────────────────────────

export const WORK_FIELDS = [
  'type', 'title', 'year', 'year_note', 'edition', 'volumes', 'place', 'publisher', 'series', 'series_number',
  'pages', 'container_title', 'issue', 'page_range', 'isbn', 'issn', 'translated_from', 'url', 'notes', 'contents',
] as const
export type WorkField = (typeof WORK_FIELDS)[number]

export interface WorkDraft {
  id: string | null
  publicId?: string
  fields: Record<WorkField, string>
  comments: string
  people: { personId: string; role: Role }[]
  subjectIds: string[]
  institutionIds: string[]
  /** key: a stable id for React lists, also for originals not saved yet. */
  originals: { key: string; id: string | null; title: string; otherNames: OtherName[] }[]
  otherNames: OtherName[]
  files: WorkFile[]
}

export function emptyDraft(): WorkDraft {
  const fields = Object.fromEntries(WORK_FIELDS.map((f) => [f, ''])) as Record<WorkField, string>
  fields.type = 'book'
  return { id: null, fields, comments: '', people: [], subjectIds: [], institutionIds: [], originals: [], otherNames: [], files: [] }
}

export async function loadWorkDraft(publicId: string): Promise<WorkDraft | null> {
  const work = await getWork(publicId)
  if (!work) return null
  const internal = must(await supabase.from('works_internal').select('comments').eq('work_id', work.id).maybeSingle())
  return draftFromWork(work, internal?.comments ?? '')
}

function draftFromWork(w: Work, comments: string): WorkDraft {
  const text = (v: string | number | undefined) => (v === undefined ? '' : String(v))
  return {
    id: w.id,
    publicId: w.publicId,
    fields: {
      type: w.type, title: w.title, year: text(w.year), year_note: text(w.yearNote), edition: text(w.edition),
      volumes: text(w.volumes), place: text(w.place), publisher: text(w.publisher), series: text(w.series),
      series_number: text(w.seriesNumber), pages: text(w.pages), container_title: text(w.containerTitle),
      issue: text(w.issue), page_range: text(w.pageRange), isbn: text(w.isbn), issn: text(w.issn),
      translated_from: text(w.translatedFrom), url: text(w.url), notes: text(w.notes), contents: text(w.contents),
    },
    comments,
    people: w.people.map((wp) => ({ personId: wp.person.id, role: wp.role })),
    subjectIds: w.subjects.map((s) => s.id),
    institutionIds: w.institutions.map((i) => i.id),
    originals: w.originals.map((o) => ({ key: o.id, id: o.id, title: o.title, otherNames: o.otherTitles })),
    otherNames: w.otherTitles,
    files: w.files,
  }
}

/** Saves the whole record in one transaction. Returns its public id (RLDJS-0042). */
export async function saveWork(d: WorkDraft): Promise<string> {
  const payload = {
    id: d.id,
    work: { ...d.fields, type: d.fields.type as WorkType },
    comments: d.comments,
    people: d.people.map((p) => ({ person_id: p.personId, role: p.role })),
    subject_ids: d.subjectIds,
    institution_ids: d.institutionIds,
    originals: d.originals.map((o) => ({ id: o.id, title: o.title, other_names: o.otherNames })),
    other_names: d.otherNames,
  }
  return must(await supabase.rpc('save_work', { payload: payload as unknown as Json }))
}

export async function deleteWork(work: { id: string; files: WorkFile[] }) {
  mustChange(await supabase.from('works').delete().eq('id', work.id).select('id'))
  // The file records went with the work; the stored files themselves are removed after.
  if (work.files.length) await supabase.storage.from('work-files').remove(work.files.map((f) => f.storagePath))
}

// ── Files ────────────────────────────────────────────────────────────────────

export const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const MAX_FILE_BYTES = 50 * 1024 * 1024

export async function uploadFile(workId: string, file: File): Promise<void> {
  const extension = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin'
  const path = `${workId}/${crypto.randomUUID()}.${extension}`
  const stored = await supabase.storage.from('work-files').upload(path, file, { contentType: file.type, upsert: false })
  if (stored.error) throw stored.error
  const row = await supabase.from('work_files').insert({
    work_id: workId,
    storage_path: path,
    file_name: file.name,
    mime_type: file.type,
    size_bytes: file.size,
    visibility: 'admin',
  })
  if (row.error) {
    await supabase.storage.from('work-files').remove([path])
    throw row.error
  }
}

export async function updateFile(id: string, patch: { visibility?: 'public' | 'admin'; rights_note?: string | null }) {
  mustChange(await supabase.from('work_files').update(patch).eq('id', id).select('id'))
}

export async function deleteFile(file: WorkFile) {
  mustChange(await supabase.from('work_files').delete().eq('id', file.id).select('id'))
  await supabase.storage.from('work-files').remove([file.storagePath])
}

export async function listFiles(workId: string): Promise<(WorkFile & { visibility: 'public' | 'admin' })[]> {
  const rows = must(
    await supabase
      .from('work_files')
      .select('id, file_name, mime_type, size_bytes, storage_path, rights_note, visibility')
      .eq('work_id', workId)
      .order('created_at'),
  )
  return rows.map((f) => ({
    id: f.id,
    fileName: f.file_name,
    mimeType: f.mime_type,
    sizeBytes: f.size_bytes,
    storagePath: f.storage_path,
    rightsNote: f.rights_note ?? undefined,
    visibility: f.visibility,
  }))
}

// ── Open questions ───────────────────────────────────────────────────────────

export interface Question {
  id: string
  field: string
  kind: string
  currentValue: string
  explanation: string
  work?: { publicId: string; title: string }
  person?: { id: string; label: string }
}

export async function listQuestions(): Promise<{ open: Question[]; closed: number }> {
  const [open, closed] = await Promise.all([
    supabase
      .from('review_items')
      .select('id, field, kind, current_value, explanation, works(public_id, title), people(id, family_name, given_name)')
      .eq('status', 'open'),
    supabase.from('review_items').select('id', { count: 'exact', head: true }).neq('status', 'open'),
  ])
  const rows = must(open).map((r) => ({
    id: r.id,
    field: r.field,
    kind: r.kind,
    currentValue: r.current_value,
    explanation: r.explanation,
    work: r.works ? { publicId: r.works.public_id, title: r.works.title } : undefined,
    person: r.people
      ? { id: r.people.id, label: [r.people.family_name, r.people.given_name].filter(Boolean).join(', ') }
      : undefined,
  }))
  rows.sort((a, b) => (a.work?.publicId ?? '~').localeCompare(b.work?.publicId ?? '~') || a.field.localeCompare(b.field))
  return { open: rows, closed: closed.count ?? 0 }
}

/** Fields a question can be answered for directly; the rest are settled by editing the record. */
export const ANSWERABLE = new Set([
  'works.year', 'works.publisher', 'works.place', 'works.pages', 'works.page_range', 'works.isbn', 'works.issn',
  'works.translated_from', 'works.edition', 'works.series',
])

export async function answerQuestion(id: string, answer: string) {
  must(await supabase.rpc('answer_question', { item: id, answer }))
}

export async function closeQuestion(id: string, outcome: 'edited' | 'rejected') {
  must(await supabase.rpc('close_question', { item: id, outcome }))
}

export async function countOpenQuestions(): Promise<number> {
  const r = await supabase.from('review_items').select('id', { count: 'exact', head: true }).eq('status', 'open')
  if (r.error) throw withStatus(r.error, r.status)
  return r.count ?? 0
}

// ── Overview ─────────────────────────────────────────────────────────────────

export async function loadOverview() {
  const [works, questions, recent] = await Promise.all([
    supabase.from('works').select('id', { count: 'exact', head: true }),
    countOpenQuestions(),
    supabase.from('works').select('public_id, title, updated_at').order('updated_at', { ascending: false }).limit(8),
  ])
  if (works.error) throw withStatus(works.error, works.status)
  return { works: works.count ?? 0, questions, recent: must(recent) }
}

// ── People ───────────────────────────────────────────────────────────────────

export interface PersonDraft {
  id: string
  familyName: string
  givenName: string
  nameOrder: NameOrder
  birthYear: string
  deathYear: string
  datesNote: string
  otherNames: OtherName[]
  workCount: number
}

export async function loadPersonDraft(id: string): Promise<PersonDraft | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const row = must(
    await supabase
      .from('people')
      .select('id, family_name, given_name, name_order, birth_year, death_year, dates_note, other_names(name, lang), work_people(work_id)')
      .eq('id', id)
      .maybeSingle(),
  )
  if (!row) return null
  return {
    id: row.id,
    familyName: row.family_name,
    givenName: row.given_name,
    nameOrder: row.name_order,
    birthYear: row.birth_year?.toString() ?? '',
    deathYear: row.death_year?.toString() ?? '',
    datesNote: row.dates_note ?? '',
    otherNames: row.other_names,
    workCount: new Set(row.work_people.map((w) => w.work_id)).size,
  }
}

const yearOrNull = (v: string) => (v.trim() ? Number(v) : null)

export async function savePerson(p: PersonDraft) {
  mustChange(
    await supabase
      .from('people')
      .update({
        family_name: p.familyName.trim(),
        given_name: p.givenName.trim(),
        name_order: p.nameOrder,
        birth_year: yearOrNull(p.birthYear),
        death_year: yearOrNull(p.deathYear),
        dates_note: p.datesNote.trim() || null,
      })
      .eq('id', p.id)
      .select('id'),
  )
  await replaceOtherNames('person_id', p.id, p.otherNames)
}

/** Replaces the other names attached to one person or subject. */
async function replaceOtherNames(column: 'person_id' | 'subject_id', id: string, names: OtherName[]) {
  const keep = names
    .filter((n) => n.name.trim())
    .map((n) => ({ person_id: column === 'person_id' ? id : null, subject_id: column === 'subject_id' ? id : null, name: n.name.trim(), lang: n.lang as NameLang }))
  must(await supabase.from('other_names').delete().eq(column, id).select('id'))
  if (keep.length) must(await supabase.from('other_names').insert(keep).select('id'))
}

export async function mergePeople(keep: string, remove: string) {
  must(await supabase.rpc('merge_people', { keep, remove }))
}

export async function deletePerson(id: string) {
  mustChange(await supabase.from('people').delete().eq('id', id).select('id'))
}

// ── Subjects ─────────────────────────────────────────────────────────────────

export interface SubjectDraft {
  id: string
  name: string
  otherNames: OtherName[]
  workCount: number
}

export async function loadSubjects(): Promise<SubjectDraft[]> {
  const rows = must(await supabase.from('subjects').select('id, name, other_names(name, lang), work_subjects(work_id)').order('name'))
  return rows.map((r) => ({ id: r.id, name: r.name, otherNames: r.other_names, workCount: r.work_subjects.length }))
}

export async function saveSubject(s: SubjectDraft) {
  mustChange(await supabase.from('subjects').update({ name: s.name.trim() }).eq('id', s.id).select('id'))
  await replaceOtherNames('subject_id', s.id, s.otherNames)
}

// ── Site texts ───────────────────────────────────────────────────────────────

export async function saveSettings(values: Record<SettingKey, { en: string; ro: string }>) {
  const rows = Object.entries(values).map(([key, v]) => ({ key, value_en: v.en.trim(), value_ro: v.ro.trim() }))
  must(await supabase.from('site_settings').upsert(rows).select('key'))
  clearSettingsCache()
}

export async function changePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}
