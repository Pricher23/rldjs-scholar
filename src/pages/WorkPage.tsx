import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { BibEntry } from '../components/BibEntry'
import { CitationModal } from '../components/CitationModal'
import { ErrorState, PageLoading } from '../components/States'
import { CitationBox, OriginalWorks, WorkDataBlock, WorkFiles } from '../components/WorkDetails'
import { SITE_NAME } from '../config'
import { getOtherEditions, getSettings, getWork } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import { personHref, subjectHref, workHref } from '../lib/routes'
import type { Work } from '../lib/types'
import { useAsync, useDocumentTitle } from '../lib/useAsync'
import { NotFound } from './NotFoundPage'

function OtherEditions({ work }: { work: Work }) {
  const { t } = useI18n()
  const editions = useAsync(() => getOtherEditions(work), [work])
  if (editions.status !== 'ready' || editions.data.length === 0) return null
  return (
    <section aria-labelledby="work-editions" className="mt-8">
      <h2 id="work-editions" className="mb-1 text-heading font-semibold">
        {t.work.otherEditions}
      </h2>
      <ul>
        {editions.data.map((other) => (
          <li key={other.id} className="border-b border-rule py-2">
            <BibEntry work={other} href={workHref(other)} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The teacher's text from Site settings. Hidden until he writes one. */
function HowToGetACopy() {
  const { t, lang } = useI18n()
  const settings = useAsync(getSettings, [])
  if (settings.status !== 'ready') return null
  const text = settings.data.how_to_get_a_copy[lang] || settings.data.how_to_get_a_copy.en
  if (!text.trim()) return null
  return (
    <section aria-labelledby="work-copy" className="mt-8 max-w-measure border-l-2 border-ink pl-4">
      <h2 id="work-copy" className="mb-1 text-heading font-semibold">
        {t.work.howToGet}
      </h2>
      <p className="font-serif text-body whitespace-pre-line">{text}</p>
    </section>
  )
}

function WorkView({ work }: { work: Work }) {
  const { t } = useI18n()
  const [citing, setCiting] = useState(false)
  const { isAdmin } = useAuth()
  useDocumentTitle(work.title, SITE_NAME)

  return (
    <article className="max-w-3xl">
      <p className="flex flex-wrap gap-x-4 text-ink-2">
        {t.workType[work.type]}
        {isAdmin && (
          <Link to={`/admin/work/${work.publicId}`} className="no-print font-semibold">
            {t.admin.edit}
          </Link>
        )}
      </p>
      <h1 lang="ro" className="mt-1 max-w-measure font-serif text-title font-semibold">
        {work.title}
      </h1>
      <OriginalWorks work={work} />

      <div className="mt-6">
        <WorkDataBlock work={work} personHref={personHref} />
      </div>

      {work.notes && (
        <section aria-labelledby="work-notes" className="mt-8">
          <h2 id="work-notes" className="mb-2 text-heading font-semibold">
            {t.work.notes}
          </h2>
          <p lang="en" className="max-w-measure font-serif text-body">
            {work.notes}
          </p>
        </section>
      )}

      {work.contents && (
        <section aria-labelledby="work-contents" className="mt-8">
          <h2 id="work-contents" className="mb-2 text-heading font-semibold">
            {t.work.contents}
          </h2>
          <p lang="ro" className="max-w-measure font-serif text-body whitespace-pre-line">
            {work.contents}
          </p>
        </section>
      )}

      {work.subjects.length > 0 && (
        <section aria-labelledby="work-subjects" className="mt-8">
          <h2 id="work-subjects" className="mb-2 text-heading font-semibold">
            {t.work.subjects}
          </h2>
          <ul className="flex flex-wrap gap-x-4">
            {work.subjects.map((s) => (
              <li key={s.id}>
                <Link to={subjectHref(s.id)}>{s.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <OtherEditions work={work} />

      <div className="mt-8">
        <WorkFiles work={work} />
      </div>

      <HowToGetACopy />

      <div className="mt-8">
        <CitationBox work={work} onOpen={() => setCiting(true)} />
      </div>

      {citing && <CitationModal work={work} onClose={() => setCiting(false)} />}
    </article>
  )
}

export function WorkPage() {
  const { t } = useI18n()
  const { publicId = '' } = useParams()
  const id = publicId.toUpperCase()
  const work = useAsync(() => getWork(id), [id])

  if (work.status === 'loading') return <PageLoading />
  if (work.status === 'error') return <ErrorState problem={work.problem} onRetry={work.retry} />
  if (!work.data) return <NotFound message={t.notFound.work(id)} />
  return <WorkView key={work.data.id} work={work.data} />
}
