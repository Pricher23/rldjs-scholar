import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router'
import { ErrorState, PageLoading } from '../components/States'
import { SITE_NAME } from '../config'
import { formatBytes } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { ROLE_ORDER, type NameOrder, type Role, type WorkType } from '../lib/types'
import { useAsync, useDocumentTitle } from '../lib/useAsync'
import { NotFound } from '../pages/NotFoundPage'
import {
  createInstitution,
  createPerson,
  createSubject,
  deleteFile,
  deleteWork,
  emptyDraft,
  FILE_TYPES,
  listFiles,
  loadEditorLists,
  loadWorkDraft,
  MAX_FILE_BYTES,
  saveWork,
  updateFile,
  uploadFile,
  type EditorLists,
  type PersonItem,
  type WorkDraft,
  type WorkField,
} from './adminApi'
import { useAdminStrings } from './strings'
import { buttonClass, errorMessage, Field, inputClass, OtherNamesEditor, Picker, Section, Status } from './ui'

const WORK_TYPES: WorkType[] = ['book', 'edited_book', 'book_chapter', 'journal_article', 'journal', 'dictionary', 'textbook', 'dissertation', 'cd_rom']
const LANGUAGES = ['English', 'French', 'German', 'Russian', 'Japanese']

export const personLabel = (p: Pick<PersonItem, 'familyName' | 'givenName' | 'nameOrder'>) =>
  p.nameOrder === 'family_first' ? `${p.familyName} ${p.givenName}`.trim() : `${p.givenName} ${p.familyName}`.trim()
const personDates = (p: PersonItem) => (p.birthYear || p.deathYear ? `${p.birthYear ?? ''}–${p.deathYear ?? ''}` : undefined)

/** Which fields a type of work uses. A field that already has a value is always shown. */
function usesField(type: string, field: WorkField): boolean {
  const part = type === 'journal_article' || type === 'book_chapter'
  switch (field) {
    case 'container_title':
    case 'page_range':
      return part
    case 'issue':
      return type === 'journal_article' || type === 'journal'
    case 'issn':
      return type === 'journal_article' || type === 'journal'
    case 'isbn':
    case 'edition':
    case 'volumes':
    case 'series':
    case 'series_number':
    case 'pages':
      return type !== 'journal_article'
    case 'place':
    case 'publisher':
      return type !== 'journal_article'
    default:
      return true
  }
}

function validate(d: WorkDraft, s: ReturnType<typeof useAdminStrings>): Partial<Record<WorkField | 'originals', string>> {
  const e: Partial<Record<WorkField | 'originals', string>> = {}
  const f = d.fields
  if (!f.title.trim()) e.title = s.work.errors.title
  if (f.year.trim() && !(/^\d{3,4}$/.test(f.year.trim()) && +f.year >= 600 && +f.year <= 2200)) e.year = s.work.errors.year
  if (f.volumes.trim() && !/^[1-9]\d*$/.test(f.volumes.trim())) e.volumes = s.work.errors.volumes
  if (f.url.trim() && !/^https?:\/\//i.test(f.url.trim())) e.url = s.work.errors.url
  if (d.originals.some((o) => !o.title.trim())) e.originals = s.work.errors.original
  return e
}

// ── People ───────────────────────────────────────────────────────────────────

function NewPersonForm({ initial, onCreated, onCancel }: { initial: string; onCreated: (p: PersonItem) => void; onCancel: () => void }) {
  const s = useAdminStrings()
  const [family, given] = initial.includes(',')
    ? initial.split(',').map((x) => x.trim())
    : [initial.split(' ').slice(-1)[0] ?? '', initial.split(' ').slice(0, -1).join(' ')]
  const [familyName, setFamily] = useState(family)
  const [givenName, setGiven] = useState(given ?? '')
  const [nameOrder, setOrder] = useState<NameOrder>('given_first')
  const [error, setError] = useState('')

  const create = async () => {
    if (!familyName.trim()) return setError(s.person.errors.family)
    try {
      onCreated(await createPerson({ familyName, givenName, nameOrder }))
    } catch (e) {
      setError(s.common.error(errorMessage(e)))
    }
  }

  return (
    <div className="mt-2 max-w-xl space-y-3 border border-ink-2 p-3">
      <p className="font-semibold">{s.work.newPerson}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={s.person.familyName}>{(p) => <input {...p} value={familyName} onChange={(e) => setFamily(e.target.value)} className={inputClass} />}</Field>
        <Field label={s.person.givenName}>{(p) => <input {...p} value={givenName} onChange={(e) => setGiven(e.target.value)} className={inputClass} />}</Field>
      </div>
      <Field label={s.person.nameOrder}>
        {(p) => (
          <select {...p} value={nameOrder} onChange={(e) => setOrder(e.target.value as NameOrder)} className={inputClass}>
            <option value="given_first">{s.person.order.given_first}</option>
            <option value="family_first">{s.person.order.family_first}</option>
          </select>
        )}
      </Field>
      <div className="flex gap-3">
        <button type="button" onClick={create} className={buttonClass.secondary}>
          {s.common.add}
        </button>
        <button type="button" onClick={onCancel} className={buttonClass.link}>
          {s.common.cancel}
        </button>
      </div>
      <Status error={error} />
    </div>
  )
}

function PeopleEditor({
  value,
  onChange,
  people,
  onPersonCreated,
}: {
  value: WorkDraft['people']
  onChange: (next: WorkDraft['people']) => void
  people: PersonItem[]
  onPersonCreated: (p: PersonItem) => void
}) {
  const s = useAdminStrings()
  const { t } = useI18n()
  const [role, setRole] = useState<Role>('author')
  const [creating, setCreating] = useState<string | null>(null)
  const byId = new Map(people.map((p) => [p.id, p]))
  const roleLabel = (r: Role) => (r === 'subject' ? t.role.subject : t.role[r])
  const move = (i: number, by: number) => {
    const next = [...value]
    const [item] = next.splice(i, 1)
    next.splice(i + by, 0, item)
    onChange(next)
  }

  return (
    <div>
      {value.length > 0 && (
        <ol className="mb-3 max-w-2xl">
          {value.map((wp, i) => {
            const person = byId.get(wp.personId)
            return (
              <li key={`${wp.personId}-${wp.role}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-rule py-1.5">
                <select
                  aria-label={s.work.people}
                  value={wp.role}
                  onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, role: e.target.value as Role } : x)))}
                  className="rounded-sm border border-ink-2 bg-paper px-1 py-1"
                >
                  {ROLE_ORDER.map((r) => (
                    <option key={r} value={r}>
                      {roleLabel(r)}
                    </option>
                  ))}
                </select>
                <span className="font-serif text-body">{person ? personLabel(person) : wp.personId}</span>
                {person && <span className="text-ink-2 tabular-nums">{personDates(person)}</span>}
                <span className="ml-auto flex gap-3">
                  <Link to={`/admin/person/${wp.personId}`}>{s.common.edit}</Link>
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={s.common.moveUp} className="px-1 disabled:opacity-30">
                    ↑
                  </button>
                  <button type="button" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={s.common.moveDown} className="px-1 disabled:opacity-30">
                    ↓
                  </button>
                  <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className={buttonClass.link}>
                    {s.common.remove}
                  </button>
                </span>
              </li>
            )
          })}
        </ol>
      )}
      <div className="flex flex-wrap items-start gap-2">
        <select aria-label={s.work.addPerson} value={role} onChange={(e) => setRole(e.target.value as Role)} className="rounded-sm border border-ink-2 bg-paper px-1 py-1.5">
          {ROLE_ORDER.map((r) => (
            <option key={r} value={r}>
              {roleLabel(r)}
            </option>
          ))}
        </select>
        <div className="min-w-64 flex-1">
          <Picker
            label={s.work.addPerson}
            items={people.map((p) => ({ id: p.id, label: personLabel(p), detail: personDates(p) }))}
            exclude={value.filter((v) => v.role === role).map((v) => v.personId)}
            onPick={(id) => onChange([...value, { personId: id, role }])}
            onCreate={(text) => setCreating(text)}
          />
        </div>
      </div>
      {creating !== null && (
        <NewPersonForm
          initial={creating}
          onCancel={() => setCreating(null)}
          onCreated={(p) => {
            onPersonCreated(p)
            onChange([...value, { personId: p.id, role }])
            setCreating(null)
          }}
        />
      )}
    </div>
  )
}

// ── Subjects and institutions ────────────────────────────────────────────────

function ChipsEditor({
  label,
  value,
  onChange,
  items,
  onCreate,
}: {
  label: string
  value: string[]
  onChange: (next: string[]) => void
  items: { id: string; name: string }[]
  onCreate: (name: string) => Promise<{ id: string; name: string }>
}) {
  const s = useAdminStrings()
  const [error, setError] = useState('')
  const byId = new Map(items.map((i) => [i.id, i.name]))
  return (
    <div>
      {value.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {value.map((id) => (
            <li key={id} className="flex items-center gap-2 rounded-sm border border-ink-2 py-0.5 pr-1 pl-2">
              {byId.get(id) ?? id}
              <button type="button" aria-label={`${s.common.remove}: ${byId.get(id)}`} onClick={() => onChange(value.filter((v) => v !== id))} className="px-1 text-ink-2 hover:text-ink">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <Picker
        label={label}
        items={items.map((i) => ({ id: i.id, label: i.name }))}
        exclude={value}
        onPick={(id) => onChange([...value, id])}
        onCreate={async (name) => {
          try {
            const created = await onCreate(name)
            onChange([...value, created.id])
          } catch (e) {
            setError(s.common.error(errorMessage(e)))
          }
        }}
      />
      <Status error={error} />
    </div>
  )
}

// ── Originals ────────────────────────────────────────────────────────────────

function OriginalsEditor({
  value,
  onChange,
  originals,
  error,
}: {
  value: WorkDraft['originals']
  onChange: (next: WorkDraft['originals']) => void
  originals: EditorLists['originals']
  error?: string
}) {
  const s = useAdminStrings()
  const set = (i: number, patch: Partial<WorkDraft['originals'][number]>) => onChange(value.map((o, j) => (j === i ? { ...o, ...patch } : o)))
  return (
    <div className="space-y-4">
      {value.map((o, i) => (
        <div key={o.key} className="max-w-2xl space-y-3 border-l-2 border-ink-2 pl-3">
          <Field label={s.work.originalTitle} error={error && !o.title.trim() ? error : undefined}>
            {(p) => <input {...p} lang="ja-Latn" value={o.title} onChange={(e) => set(i, { title: e.target.value })} className={inputClass} />}
          </Field>
          <div>
            <p className="mb-1 font-semibold">{s.work.otherTitles}</p>
            <OtherNamesEditor value={o.otherNames} onChange={(otherNames) => set(i, { otherNames })} addLabel={s.work.addTitle} />
          </div>
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className={buttonClass.link}>
            {s.common.remove}
          </button>
        </div>
      ))}
      <Picker
        label={s.work.addOriginal}
        items={originals.map((o) => ({ id: o.id, label: o.title, detail: o.otherNames.map((n) => n.name).join(' · ') || undefined }))}
        exclude={value.map((o) => o.id ?? '')}
        onPick={(id) => {
          const o = originals.find((x) => x.id === id)!
          onChange([...value, { key: o.id, id: o.id, title: o.title, otherNames: o.otherNames }])
        }}
        onCreate={(title) => onChange([...value, { key: crypto.randomUUID(), id: null, title, otherNames: [] }])}
      />
    </div>
  )
}

// ── Files ────────────────────────────────────────────────────────────────────

function FilesEditor({ workId }: { workId: string }) {
  const s = useAdminStrings()
  const [reload, setReload] = useState(0)
  const files = useAsync(() => listFiles(workId), [workId, reload])
  const [status, setStatus] = useState<{ message?: string; error?: string }>({})
  const input = useRef<HTMLInputElement>(null)

  const run = async (action: () => Promise<void>, message?: string) => {
    setStatus({ message: s.common.saving })
    try {
      await action()
      setStatus({ message: message ?? s.common.saved })
      setReload((n) => n + 1)
    } catch (e) {
      setStatus({ error: s.common.error(errorMessage(e)) })
    }
  }

  const upload = (file: File | undefined) => {
    if (!file) return
    if (!FILE_TYPES.includes(file.type)) return setStatus({ error: s.work.fileType })
    if (file.size > MAX_FILE_BYTES) return setStatus({ error: s.work.fileTooBig })
    void run(() => uploadFile(workId, file)).finally(() => {
      if (input.current) input.current.value = ''
    })
  }

  return (
    <div>
      {files.status === 'error' && <ErrorState onRetry={files.retry} />}
      {files.status === 'ready' && files.data.length > 0 && (
        <ul className="mb-3 max-w-2xl">
          {files.data.map((f) => (
            <li key={f.id} className="space-y-2 border-b border-rule py-2">
              <p className="flex flex-wrap items-baseline gap-x-3">
                <span className="font-serif">{f.fileName}</span>
                <span className="text-ink-2 tabular-nums">{formatBytes(f.sizeBytes)}</span>
                <select
                  aria-label={`${f.fileName}: ${s.work.visibility.public} / ${s.work.visibility.admin}`}
                  value={f.visibility}
                  onChange={(e) => run(() => updateFile(f.id, { visibility: e.target.value as 'public' | 'admin' }))}
                  className="rounded-sm border border-ink-2 bg-paper px-1 py-0.5"
                >
                  <option value="admin">{s.work.visibility.admin}</option>
                  <option value="public">{s.work.visibility.public}</option>
                </select>
                <button type="button" onClick={() => window.confirm(s.work.deleteFile(f.fileName)) && run(() => deleteFile(f))} className={`ml-auto ${buttonClass.link}`}>
                  {s.common.delete}
                </button>
              </p>
              <Field label={s.work.rightsNote} hint={s.work.rightsHint}>
                {(p) => (
                  <input
                    {...p}
                    defaultValue={f.rightsNote ?? ''}
                    onBlur={(e) => e.target.value !== (f.rightsNote ?? '') && run(() => updateFile(f.id, { rights_note: e.target.value.trim() || null }))}
                    className={inputClass}
                  />
                )}
              </Field>
            </li>
          ))}
        </ul>
      )}
      <label className={`inline-block cursor-pointer ${buttonClass.secondary}`}>
        {s.work.upload}
        <input ref={input} type="file" accept={FILE_TYPES.join(',')} onChange={(e) => upload(e.target.files?.[0])} className="sr-only" />
      </label>
      <div className="mt-2">
        <Status {...status} />
      </div>
    </div>
  )
}

// ── The page ─────────────────────────────────────────────────────────────────

function Editor({ initial, lists: initialLists }: { initial: WorkDraft; lists: EditorLists }) {
  const s = useAdminStrings()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [lists, setLists] = useState(initialLists)
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({})
  const [status, setStatus] = useState<{ message?: string; error?: string }>({})
  const [saving, setSaving] = useState(false)
  const dirty = JSON.stringify(draft) !== saved
  useDocumentTitle(draft.publicId ? `${s.work.editTitle}: ${initial.fields.title}` : s.work.newTitle, SITE_NAME)

  // Ask before leaving with unsaved changes, inside the site and when closing the tab.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (blocker.state === 'blocked') {
      if (window.confirm(s.common.unsaved)) blocker.proceed()
      else blocker.reset()
    }
  }, [blocker, s])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const setField = (field: WorkField, value: string) => setDraft((d) => ({ ...d, fields: { ...d.fields, [field]: value } }))
  const set = <K extends keyof WorkDraft>(key: K, value: WorkDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const found = validate(draft, s)
    setErrors(found)
    if (Object.keys(found).length) {
      setStatus({ error: Object.values(found)[0] })
      return
    }
    setSaving(true)
    setStatus({ message: s.common.saving })
    try {
      const publicId = await saveWork(draft)
      if (!draft.id) {
        // Mark as saved first, so the unsaved-changes check lets the page change.
        setSaved(JSON.stringify(draft))
        setTimeout(() => navigate(`/admin/work/${publicId}`, { replace: true }), 0)
        return
      }
      // Reload what the database now holds: new originals get their ids, text comes back trimmed.
      const fresh = await loadWorkDraft(publicId)
      if (fresh) {
        setDraft(fresh)
        setSaved(JSON.stringify(fresh))
      }
      setStatus({ message: s.common.saved })
    } catch (e) {
      setStatus({ error: s.common.error(errorMessage(e)) })
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!draft.id || !window.confirm(s.work.deleteConfirm(initial.fields.title))) return
    try {
      await deleteWork({ id: draft.id, files: await listFiles(draft.id) })
      setSaved(JSON.stringify(draft))
      setTimeout(() => navigate('/admin', { replace: true }), 0)
    } catch (e) {
      setStatus({ error: s.common.error(errorMessage(e)) })
    }
  }

  const f = draft.fields
  const shown = (field: WorkField) => usesField(f.type, field) || f[field].trim() !== ''
  const text = (field: WorkField, label: string, hint?: string, props: Record<string, unknown> = {}) =>
    shown(field) && (
      <Field label={label} hint={hint} error={errors[field]}>
        {(p) => <input {...p} {...props} value={f[field]} onChange={(e) => setField(field, e.target.value)} className={inputClass} />}
      </Field>
    )
  const area = (field: WorkField | 'comments', label: string, hint?: string) => (
    <Field label={label} hint={hint} className="sm:col-span-2">
      {(p) => (
        <textarea
          {...p}
          rows={3}
          value={field === 'comments' ? draft.comments : f[field]}
          onChange={(e) => (field === 'comments' ? set('comments', e.target.value) : setField(field, e.target.value))}
          className={inputClass}
        />
      )}
    </Field>
  )

  return (
    <form onSubmit={save} noValidate className="max-w-4xl">
      <p className="text-ink-2 tabular-nums">{draft.publicId ? `${s.work.record} ${draft.publicId}` : s.work.newTitle}</p>
      <h1 lang="ro" className="mb-6 font-serif text-title font-semibold">
        {initial.fields.title || s.work.newTitle}
      </h1>

      <Section title={s.work.details}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={s.work.type}>
            {(p) => (
              <select {...p} value={f.type} onChange={(e) => setField('type', e.target.value)} className={inputClass}>
                {WORK_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t.workType[type]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div />
          <Field label={s.work.title} hint={s.work.titleHint} error={errors.title} className="sm:col-span-2">
            {(p) => <input {...p} lang="ro" required value={f.title} onChange={(e) => setField('title', e.target.value)} className={inputClass} />}
          </Field>
          {shown('container_title') && (
            <Field label={s.work.container[f.type] ?? s.work.container.book_chapter} className="sm:col-span-2">
              {(p) => <input {...p} lang="ro" value={f.container_title} onChange={(e) => setField('container_title', e.target.value)} className={inputClass} />}
            </Field>
          )}
          {text('year', s.work.year, undefined, { inputMode: 'numeric' })}
          {text('year_note', s.work.yearNote, s.work.yearNoteHint)}
          {text('issue', s.work.issue)}
          {text('page_range', s.work.pageRange)}
          {text('place', s.work.place)}
          {text('publisher', s.work.publisher)}
          {text('series', s.work.series)}
          {text('series_number', s.work.seriesNumber)}
          {text('edition', s.work.edition)}
          {text('volumes', s.work.volumes, undefined, { inputMode: 'numeric' })}
          {text('pages', s.work.pages)}
          {text('isbn', s.work.isbn)}
          {text('issn', s.work.issn)}
          {shown('translated_from') && (
            <Field label={s.work.translatedFrom} hint={s.work.translatedFromHint}>
              {(p) => (
                <>
                  <input {...p} list="languages" value={f.translated_from} onChange={(e) => setField('translated_from', e.target.value)} className={inputClass} />
                  <datalist id="languages">
                    {LANGUAGES.map((l) => (
                      <option key={l} value={l} />
                    ))}
                  </datalist>
                </>
              )}
            </Field>
          )}
          {text('url', s.work.url, s.work.urlHint, { type: 'url' })}
          {area('notes', s.work.notes)}
          {area('contents', s.work.contents, s.work.contentsHint)}
          {area('comments', s.work.comments, s.work.commentsHint)}
        </div>
      </Section>

      <Section title={s.work.people} hint={s.work.peopleHint}>
        <PeopleEditor
          value={draft.people}
          onChange={(people) => set('people', people)}
          people={lists.people}
          onPersonCreated={(p) => setLists((l) => ({ ...l, people: [...l.people, p] }))}
        />
      </Section>

      <Section title={s.work.originals} hint={s.work.originalsHint}>
        <OriginalsEditor value={draft.originals} onChange={(originals) => set('originals', originals)} originals={lists.originals} error={errors.originals} />
      </Section>

      <Section title={s.work.otherTitles} hint={s.work.otherTitlesHint}>
        <OtherNamesEditor value={draft.otherNames} onChange={(otherNames) => set('otherNames', otherNames)} addLabel={s.work.addTitle} />
      </Section>

      <Section title={s.work.subjects}>
        <ChipsEditor
          label={s.work.subjects}
          value={draft.subjectIds}
          onChange={(ids) => set('subjectIds', ids)}
          items={lists.subjects}
          onCreate={async (name) => {
            const created = await createSubject(name)
            setLists((l) => ({ ...l, subjects: [...l.subjects, created] }))
            return created
          }}
        />
      </Section>

      <Section title={s.work.institutions}>
        <ChipsEditor
          label={s.work.institutions}
          value={draft.institutionIds}
          onChange={(ids) => set('institutionIds', ids)}
          items={lists.institutions}
          onCreate={async (name) => {
            const created = await createInstitution(name)
            setLists((l) => ({ ...l, institutions: [...l.institutions, created] }))
            return created
          }}
        />
      </Section>

      <Section title={s.work.files} hint={draft.id ? s.work.filesHint : s.work.filesNew}>
        {draft.id && <FilesEditor workId={draft.id} />}
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink bg-paper px-4 py-3">
        <button type="submit" disabled={saving} className={buttonClass.primary}>
          {saving ? s.common.saving : s.common.save}
        </button>
        {draft.publicId && <Link to={`/work/${draft.publicId}`}>{s.common.view}</Link>}
        <Status {...status} />
        {draft.id && (
          <button type="button" onClick={remove} className={`ml-auto ${buttonClass.danger}`}>
            {s.work.deleteWork}
          </button>
        )}
      </div>
    </form>
  )
}

export function WorkEditPage() {
  const { publicId = 'new' } = useParams()
  const { t } = useI18n()
  const id = publicId.toUpperCase()
  const data = useAsync(async () => {
    const [lists, draft] = await Promise.all([loadEditorLists(), id === 'NEW' ? emptyDraft() : loadWorkDraft(id)])
    return { lists, draft }
  }, [id])

  if (data.status === 'loading') return <PageLoading />
  if (data.status === 'error') return <ErrorState onRetry={data.retry} />
  if (!data.data.draft) return <NotFound message={t.notFound.work(id)} />
  return <Editor key={data.data.draft.publicId ?? 'new'} initial={data.data.draft} lists={data.data.lists} />
}
