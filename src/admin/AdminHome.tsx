import { Link } from 'react-router'
import { ErrorState, PageLoading } from '../components/States'
import { SITE_NAME } from '../config'
import { useI18n } from '../lib/i18n'
import { useAsync, useDocumentTitle } from '../lib/useAsync'
import { loadOverview } from './adminApi'
import { useAdminStrings } from './strings'

export function AdminHome() {
  const s = useAdminStrings()
  const { lang } = useI18n()
  useDocumentTitle(s.nav.title, SITE_NAME)
  const overview = useAsync(loadOverview, [])

  if (overview.status === 'loading') return <PageLoading />
  if (overview.status === 'error') return <ErrorState problem={overview.problem} onRetry={overview.retry} />
  const { works, questions, recent } = overview.data
  const date = new Intl.DateTimeFormat(lang === 'ro' ? 'ro-RO' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div className="max-w-3xl space-y-8">
      <h1 className="font-serif text-title font-semibold">{s.nav.title}</h1>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="border border-ink px-4 py-3">
          <p className="text-heading font-semibold tabular-nums">{s.home.works(works)}</p>
          <p className="mt-1 text-ink-2">{s.home.findWork}</p>
          <p className="mt-2 flex flex-wrap gap-x-4">
            <Link to="/search">{s.home.search}</Link>
            <Link to="/admin/work/new">{s.nav.newWork}</Link>
          </p>
        </div>
        <div className="border border-ink px-4 py-3">
          <p className="text-heading font-semibold tabular-nums">
            <Link to="/admin/questions">{s.home.questions(questions)}</Link>
          </p>
          <p className="mt-1 text-ink-2">{s.home.questionsHint}</p>
        </div>
      </div>
      <section>
        <h2 className="mb-1 border-b border-ink pb-1 text-heading font-semibold">{s.home.recent}</h2>
        <ul>
          {recent.map((w) => (
            <li key={w.public_id} className="flex flex-wrap items-baseline gap-x-3 border-b border-rule py-1.5">
              <span className="text-ink-2 tabular-nums">{w.public_id}</span>
              <Link to={`/admin/work/${w.public_id}`} lang="ro" className="font-serif">
                {w.title}
              </Link>
              <span className="ml-auto text-small text-ink-2 tabular-nums">{date.format(new Date(w.updated_at))}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
