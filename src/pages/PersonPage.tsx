import { Link, useParams } from 'react-router'
import { BibEntry } from '../components/BibEntry'
import { PersonName } from '../components/PersonName'
import { ErrorState, PageLoading } from '../components/States'
import { SITE_NAME } from '../config'
import { getPerson } from '../lib/api'
import { useAuth } from '../lib/auth'
import { displayName, lifeDates } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { workHref } from '../lib/routes'
import { ROLE_ORDER, type Person, type Role, type Work } from '../lib/types'
import { useAsync, useDocumentTitle } from '../lib/useAsync'
import { NotFound } from './NotFoundPage'

function PersonView({ person, works }: { person: Person; works: { role: Role; work: Work }[] }) {
  const { t, lang } = useI18n()
  const { isAdmin } = useAuth()
  useDocumentTitle(displayName(person), SITE_NAME)
  const count = new Set(works.map((w) => w.work.id)).size
  const groups = ROLE_ORDER.map((role) => ({ role, works: works.filter((w) => w.role === role).map((w) => w.work) })).filter(
    (g) => g.works.length > 0,
  )

  return (
    <article className="max-w-3xl">
      <h1 className="font-serif text-title font-semibold">
        <PersonName person={person} />
      </h1>
      {lifeDates(person) && <p className="text-ink-2 tabular-nums">{lifeDates(person)}</p>}
      {isAdmin && (
        <p className="no-print">
          <Link to={`/admin/person/${person.id}`} className="font-semibold">
            {t.admin.edit}
          </Link>
        </p>
      )}
      {person.otherNames.length > 0 && (
        <p className="mt-1 text-ink-2">
          {t.person.otherNames}:{' '}
          {person.otherNames.map((n, i) => (
            <span key={n.name}>
              {i > 0 && ' · '}
              <span lang={n.lang} className="font-serif text-body text-ink">
                {n.name}
              </span>
            </span>
          ))}
        </p>
      )}
      <p className="mt-1 text-ink-2 tabular-nums">{t.person.works(count)}</p>

      {groups.map(({ role, works }) => (
        <section key={role} aria-labelledby={`person-${role}`} className="mt-6">
          <h2 id={`person-${role}`} className="mb-1 border-b border-ink pb-1 text-heading font-semibold">
            {t.role[role]} <span className="font-normal text-ink-2 tabular-nums">({works.length})</span>
          </h2>
          <ol>
            {works.map((w) => (
              <li key={w.id} className="grid grid-cols-[3.5rem_1fr] gap-x-3 border-b border-rule py-2 font-serif text-body">
                <span className="tabular-nums text-ink-2">{w.year ?? w.yearNote ?? (lang === 'ro' ? 'f.a.' : 'n.d.')}</span>
                <BibEntry work={w} href={workHref(w)} showYear={false} omitPersonId={role === 'subject' ? undefined : person.id} />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </article>
  )
}

export function PersonPage() {
  const { t } = useI18n()
  const { id = '' } = useParams()
  const person = useAsync(() => getPerson(id), [id])

  if (person.status === 'loading') return <PageLoading />
  if (person.status === 'error') return <ErrorState problem={person.problem} onRetry={person.retry} />
  if (!person.data) return <NotFound message={t.notFound.person} />
  return <PersonView key={person.data.person.id} person={person.data.person} works={person.data.works} />
}
