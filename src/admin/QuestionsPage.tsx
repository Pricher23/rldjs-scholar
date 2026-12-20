import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ErrorState, PageLoading } from '../components/States'
import { SITE_NAME } from '../config'
import { useAsync, useDocumentTitle } from '../lib/useAsync'
import { ANSWERABLE, answerQuestion, closeQuestion, listQuestions, type Question } from './adminApi'
import { useAdminStrings } from './strings'
import { buttonClass, inputBase, Status } from './ui'

type Kind = 'all' | 'year' | 'isbn' | 'people' | 'other'

function kindOf(q: Question): Exclude<Kind, 'all'> {
  if (q.field === 'works.year') return 'year'
  if (q.field === 'works.isbn' || q.field === 'works.issn') return 'isbn'
  if (q.field.startsWith('work_people') || q.field === 'people' || q.kind === 'name_merge') return 'people'
  return 'other'
}

function QuestionCard({ q, onDone }: { q: Question; onDone: () => void }) {
  const s = useAdminStrings()
  const [answer, setAnswer] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const column = q.field.split('.').pop() ?? q.field
  const label = s.questions.fields[column] ?? column
  const answerable = ANSWERABLE.has(q.field)

  const run = async (action: () => Promise<void>) => {
    setWorking(true)
    setError('')
    try {
      await action()
      onDone()
    } catch (e) {
      setError(s.problem(e))
      setWorking(false)
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void run(() => answerQuestion(q.id, answer))
  }

  return (
    <li className="border-b border-rule py-3">
      <p className="flex flex-wrap items-baseline gap-x-3">
        {q.work && (
          <>
            <span className="text-ink-2 tabular-nums">{q.work.publicId}</span>
            <Link to={`/work/${q.work.publicId}`} lang="ro" className="font-serif text-body">
              {q.work.title}
            </Link>
          </>
        )}
        {!q.work && q.person && (
          <Link to={`/admin/person/${q.person.id}`} className="font-serif text-body">
            {q.person.label}
          </Link>
        )}
      </p>
      <p className="mt-1">
        <span className="font-semibold">{label}</span>
        {q.currentValue && (
          <span className="text-ink-2">
            {' · '}
            {s.questions.inSpreadsheet}: <span className="font-serif">{q.currentValue}</span>
          </span>
        )}
      </p>
      <p lang="en" className="text-ink-2">
        {q.explanation}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        {answerable && (
          <form onSubmit={submit} noValidate className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`answer-${q.id}`}>
              {s.questions.answer}: {label}
            </label>
            <input
              id={`answer-${q.id}`}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              inputMode={column === 'year' ? 'numeric' : undefined}
              placeholder={label}
              className={`${inputBase} w-56 max-w-full`}
            />
            <button type="submit" disabled={working || !answer.trim()} className={buttonClass.secondary}>
              {s.questions.save}
            </button>
          </form>
        )}
        {!answerable && q.work && <Link to={`/admin/work/${q.work.publicId}`}>{s.questions.editRecord}</Link>}
        {!answerable && q.person && <Link to={`/admin/person/${q.person.id}`}>{s.questions.editPerson}</Link>}
        {!answerable && (
          <button type="button" disabled={working} onClick={() => run(() => closeQuestion(q.id, 'edited'))} className={buttonClass.link}>
            {s.questions.fixedInRecord}
          </button>
        )}
        <button type="button" disabled={working} onClick={() => run(() => closeQuestion(q.id, 'rejected'))} className={buttonClass.link}>
          {s.questions.leaveEmpty}
        </button>
      </div>
      {error && (
        <div className="mt-1">
          <Status error={error} />
        </div>
      )}
    </li>
  )
}

export function QuestionsPage() {
  const s = useAdminStrings()
  useDocumentTitle(s.questions.title, SITE_NAME)
  const [kind, setKind] = useState<Kind>('all')
  const [done, setDone] = useState<string[]>([])
  const questions = useAsync(listQuestions, [])

  if (questions.status === 'loading') return <PageLoading />
  if (questions.status === 'error') return <ErrorState problem={questions.problem} onRetry={questions.retry} />

  // Answered ones leave the list at once; the count comes from the database on the next load.
  const open = questions.data.open.filter((q) => !done.includes(q.id))
  const counts = { all: open.length, year: 0, isbn: 0, people: 0, other: 0 }
  open.forEach((q) => counts[kindOf(q)]++)
  const shown = kind === 'all' ? open : open.filter((q) => kindOf(q) === kind)
  const kinds: Kind[] = ['all', 'year', 'isbn', 'people', 'other']

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-title font-semibold">
        {s.questions.title} <span className="font-normal text-ink-2 tabular-nums">({open.length})</span>
      </h1>
      <p className="mt-2 max-w-measure">{s.questions.intro}</p>
      <p className="mt-1 text-ink-2 tabular-nums">{s.questions.closed(questions.data.closed + done.length)}</p>

      <div role="group" aria-label={s.questions.title} className="mt-4 flex flex-wrap gap-2 border-b border-ink pb-3">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={`rounded-sm border px-3 py-1 ${kind === k ? 'border-ink bg-ink text-paper' : 'border-ink-2 hover:bg-rule'}`}
          >
            {k === 'all' ? s.questions.all : s.questions.kinds[k]} <span className="tabular-nums">({counts[k]})</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="py-6 font-serif text-body">{s.questions.none}</p>
      ) : (
        <ul>
          {shown.map((q) => (
            <QuestionCard key={q.id} q={q} onDone={() => setDone((d) => [...d, q.id])} />
          ))}
        </ul>
      )}
    </div>
  )
}
