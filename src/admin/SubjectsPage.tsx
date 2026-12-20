import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorState, PageLoading } from '../components/States'
import { SITE_NAME } from '../config'
import { subjectHref } from '../lib/routes'
import { useAsync, useDocumentTitle } from '../lib/useAsync'
import { loadSubjects, saveSubject, type SubjectDraft } from './adminApi'
import { useAdminStrings } from './strings'
import { buttonClass, errorMessage, inputClass, OtherNamesEditor, Status } from './ui'

function SubjectRow({ initial }: { initial: SubjectDraft }) {
  const s = useAdminStrings()
  const [subject, setSubject] = useState(initial)
  const [saved, setSaved] = useState(JSON.stringify(initial))
  const [status, setStatus] = useState<{ message?: string; error?: string }>({})
  const dirty = JSON.stringify(subject) !== saved

  const save = async () => {
    if (!subject.name.trim()) return
    setStatus({ message: s.common.saving })
    try {
      await saveSubject(subject)
      setSaved(JSON.stringify(subject))
      setStatus({ message: s.common.saved })
    } catch (e) {
      setStatus({ error: s.common.error(errorMessage(e)) })
    }
  }

  return (
    <li className="space-y-2 border-b border-rule py-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor={`subject-${subject.id}`}>
          {s.subjects.name}
        </label>
        <input
          id={`subject-${subject.id}`}
          value={subject.name}
          onChange={(e) => setSubject({ ...subject, name: e.target.value })}
          className={`${inputClass} max-w-sm`}
        />
        <Link to={subjectHref(subject.id)} className="text-ink-2 tabular-nums">
          {s.subjects.works(subject.workCount)}
        </Link>
      </div>
      <OtherNamesEditor value={subject.otherNames} onChange={(otherNames) => setSubject({ ...subject, otherNames })} addLabel={s.common.add} />
      {(dirty || status.message || status.error) && (
        <div className="flex flex-wrap items-center gap-3">
          {dirty && (
            <button type="button" onClick={save} className={buttonClass.primary}>
              {s.common.save}
            </button>
          )}
          <Status {...status} />
        </div>
      )}
    </li>
  )
}

export function SubjectsPage() {
  const s = useAdminStrings()
  useDocumentTitle(s.subjects.title, SITE_NAME)
  const subjects = useAsync(loadSubjects, [])
  if (subjects.status === 'loading') return <PageLoading />
  if (subjects.status === 'error') return <ErrorState onRetry={subjects.retry} />
  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-title font-semibold">{s.subjects.title}</h1>
      <p className="mt-2 max-w-measure">{s.subjects.intro}</p>
      <ul className="mt-4">
        {subjects.data.map((subject) => (
          <SubjectRow key={subject.id} initial={subject} />
        ))}
      </ul>
    </div>
  )
}
