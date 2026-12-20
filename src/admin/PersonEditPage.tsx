import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ErrorState, PageLoading } from '../components/States'
import { SITE_NAME } from '../config'
import { useI18n } from '../lib/i18n'
import type { NameOrder } from '../lib/types'
import { useAsync, useDocumentTitle } from '../lib/useAsync'
import { NotFound } from '../pages/NotFoundPage'
import { deletePerson, loadEditorLists, loadPersonDraft, mergePeople, savePerson, type PersonDraft } from './adminApi'
import { useAdminStrings } from './strings'
import { buttonClass, errorMessage, Field, inputClass, OtherNamesEditor, Picker, Section, Status } from './ui'
import { personLabel } from './WorkEditPage'

function PersonEditor({ initial, others }: { initial: PersonDraft; others: { id: string; label: string; detail?: string }[] }) {
  const s = useAdminStrings()
  const navigate = useNavigate()
  const [p, setP] = useState(initial)
  const [status, setStatus] = useState<{ message?: string; error?: string }>({})
  const label = personLabel(initial)
  useDocumentTitle(`${s.person.title}: ${label}`, SITE_NAME)
  const set = (patch: Partial<PersonDraft>) => setP((x) => ({ ...x, ...patch }))

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!p.familyName.trim()) return setStatus({ error: s.person.errors.family })
    if ([p.birthYear, p.deathYear].some((y) => y.trim() && !/^\d{1,4}$/.test(y.trim()))) return setStatus({ error: s.person.errors.years })
    setStatus({ message: s.common.saving })
    try {
      await savePerson(p)
      setStatus({ message: s.common.saved })
    } catch (e) {
      setStatus({ error: s.common.error(errorMessage(e)) })
    }
  }

  const merge = async (otherId: string) => {
    const other = others.find((o) => o.id === otherId)
    if (!other || !window.confirm(s.person.mergeConfirm(other.label, label))) return
    try {
      await mergePeople(p.id, otherId)
      setStatus({ message: s.person.merged })
      navigate(0)
    } catch (e) {
      setStatus({ error: s.common.error(errorMessage(e)) })
    }
  }

  const remove = async () => {
    if (!window.confirm(s.person.deleteConfirm(label))) return
    try {
      await deletePerson(p.id)
      navigate('/admin', { replace: true })
    } catch (e) {
      setStatus({ error: s.common.error(errorMessage(e)) })
    }
  }

  return (
    <div className="max-w-3xl">
      <p className="text-ink-2">{s.person.title}</p>
      <h1 className="font-serif text-title font-semibold">{label}</h1>
      <p className="mt-1 text-ink-2">
        {s.person.works(p.workCount)} <Link to={`/person/${p.id}`}>{s.common.view}</Link>
      </p>

      <form onSubmit={save} noValidate className="mt-6">
        <Section title={s.person.title}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={s.person.familyName}>{(f) => <input {...f} value={p.familyName} onChange={(e) => set({ familyName: e.target.value })} className={inputClass} />}</Field>
            <Field label={s.person.givenName}>{(f) => <input {...f} value={p.givenName} onChange={(e) => set({ givenName: e.target.value })} className={inputClass} />}</Field>
            <Field label={s.person.nameOrder}>
              {(f) => (
                <select {...f} value={p.nameOrder} onChange={(e) => set({ nameOrder: e.target.value as NameOrder })} className={inputClass}>
                  <option value="given_first">{s.person.order.given_first}</option>
                  <option value="family_first">{s.person.order.family_first}</option>
                </select>
              )}
            </Field>
            <div />
            <Field label={s.person.birthYear}>{(f) => <input {...f} inputMode="numeric" value={p.birthYear} onChange={(e) => set({ birthYear: e.target.value })} className={inputClass} />}</Field>
            <Field label={s.person.deathYear}>{(f) => <input {...f} inputMode="numeric" value={p.deathYear} onChange={(e) => set({ deathYear: e.target.value })} className={inputClass} />}</Field>
            <Field label={s.person.datesNote} hint={s.person.datesNoteHint}>
              {(f) => <input {...f} value={p.datesNote} onChange={(e) => set({ datesNote: e.target.value })} className={inputClass} />}
            </Field>
          </div>
        </Section>
        <Section title={s.person.otherNames} hint={s.person.otherNamesHint}>
          <OtherNamesEditor value={p.otherNames} onChange={(otherNames) => set({ otherNames })} addLabel={s.common.add} />
        </Section>
        <div className="flex flex-wrap items-center gap-4 border-t border-ink py-3">
          <button type="submit" className={buttonClass.primary}>
            {s.common.save}
          </button>
          <Status {...status} />
        </div>
      </form>

      <Section title={s.person.merge} hint={s.person.mergeHint}>
        <Picker label={s.person.merge} items={others} onPick={merge} />
      </Section>

      <Section title={s.person.delete} hint={p.workCount > 0 ? s.person.deleteBlocked : undefined}>
        <button type="button" disabled={p.workCount > 0} onClick={remove} className={`${buttonClass.danger} disabled:opacity-40`}>
          {s.person.delete}
        </button>
      </Section>
    </div>
  )
}

export function PersonEditPage() {
  const { id = '' } = useParams()
  const { t } = useI18n()
  const data = useAsync(async () => {
    const [person, lists] = await Promise.all([loadPersonDraft(id), loadEditorLists()])
    return { person, lists }
  }, [id])

  if (data.status === 'loading') return <PageLoading />
  if (data.status === 'error') return <ErrorState onRetry={data.retry} />
  if (!data.data.person) return <NotFound message={t.notFound.person} />
  const others = data.data.lists.people
    .filter((x) => x.id !== id)
    .map((x) => ({ id: x.id, label: personLabel(x), detail: x.birthYear || x.deathYear ? `${x.birthYear ?? ''}–${x.deathYear ?? ''}` : undefined }))
  return <PersonEditor key={id} initial={data.data.person} others={others} />
}
