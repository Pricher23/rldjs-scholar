import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { getFileLinks } from '../lib/api'
import { buildCitations, type Citations } from '../lib/citations'
import { enDash, formatBytes, lifeDates } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { SafeHtml } from '../lib/safeHtml'
import { useAsync } from '../lib/useAsync'
import { ROLE_ORDER, type OtherName, type Work } from '../lib/types'
import { PersonName } from './PersonName'

/**
 * The Japanese original(s) under the title: romanized title, Japanese script, and any other
 * titles the teacher has added (for example the English one).
 */
export function OriginalWorks({ work }: { work: Work }) {
  const { t } = useI18n()
  if (work.originals.length === 0) return <OtherTitles titles={work.otherTitles} />
  return (
    <div className="mt-1 space-y-0.5">
      <p className="text-ink-2">{work.originals.length > 1 ? t.work.originalWorks : t.work.originalWork}</p>
      {work.originals.map((o) => {
        const script = o.otherTitles.filter((n) => n.lang === 'ja')
        const others = o.otherTitles.filter((n) => n.lang !== 'ja')
        return (
          <p key={o.id} className="font-serif text-body">
            <i lang="ja-Latn">{o.title}</i>
            {script.map((n) => (
              <span key={n.name} lang="ja">
                {' '}
                {n.name}
              </span>
            ))}
            {others.map((n) => (
              <span key={n.name} className="text-ink-2">
                {' · '}
                <span className="font-sans text-ui">{t.nameLang[n.lang]}: </span>
                <span lang={n.lang}>{n.name}</span>
              </span>
            ))}
          </p>
        )
      })}
      <OtherTitles titles={work.otherTitles} />
    </div>
  )
}

/** Titles added to the work itself, for works with no Japanese original (studies, textbooks…). */
function OtherTitles({ titles }: { titles: OtherName[] }) {
  const { t } = useI18n()
  if (titles.length === 0) return null
  return (
    <p className="mt-1 text-ink-2">
      {t.work.otherTitles}:{' '}
      {titles.map((n, i) => (
        <span key={n.name}>
          {i > 0 && ' · '}
          <span className="font-serif text-body text-ink" lang={n.lang}>
            {n.name}
          </span>{' '}
          ({t.nameLang[n.lang]})
        </span>
      ))}
    </p>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-x-4 border-t border-rule py-1.5 first:border-t-0 max-sm:grid-cols-1">
      <dt className="text-ink-2">{label}</dt>
      <dd className="font-serif text-body">{children}</dd>
    </div>
  )
}

/**
 * The publication data, laid out like the okuzuke (colophon) of a Japanese book:
 * a ruled box of label and value rows, with the record number at the foot.
 */
export function WorkDataBlock({ work, personHref }: { work: Work; personHref: (id: string) => string }) {
  const { t } = useI18n()
  const w = t.work
  const people = ROLE_ORDER.flatMap((role) => work.people.filter((wp) => wp.role === role))

  return (
    <section aria-labelledby="work-data" className="max-w-measure border border-ink px-4 py-2">
      <h2 id="work-data" className="sr-only">
        {w.recordId}
      </h2>
      <dl>
        {people.map(({ person, role }) => (
          <Row key={`${role}-${person.id}`} label={role === 'subject' ? w.about : t.role[role]}>
            <Link to={personHref(person.id)}>
              <PersonName person={person} />
            </Link>
            {lifeDates(person) && <span className="text-ink-2 tabular-nums"> ({lifeDates(person)})</span>}
          </Row>
        ))}
        {work.institutions.map((i) => (
          <Row key={i.id} label={w.institution}>
            {i.name}
          </Row>
        ))}
        <Row label={w.type}>{t.workType[work.type]}</Row>
        {work.containerTitle && (
          <Row label={work.type === 'journal_article' ? w.journal : w.book}>
            <i>{work.containerTitle}</i>
          </Row>
        )}
        {work.issue && <Row label={w.issue}>{enDash(work.issue)}</Row>}
        {work.pageRange && <Row label={w.pageRange}>{enDash(work.pageRange)}</Row>}
        {(work.year || work.yearNote) && (
          <Row label={w.year}>
            <span className="tabular-nums">{work.year ?? enDash(work.yearNote ?? '')}</span>
          </Row>
        )}
        {work.edition && <Row label={w.edition}>{work.edition}</Row>}
        {work.place && <Row label={w.place}>{work.place}</Row>}
        {work.publisher && <Row label={w.publisher}>{work.publisher}</Row>}
        {work.series && (
          <Row label={w.series}>
            {work.series}
            {work.seriesNumber && `, ${work.seriesNumber}`}
          </Row>
        )}
        {work.pages && <Row label={w.pages}>{work.pages}</Row>}
        {work.isbn && (
          <Row label={w.isbn}>
            <span className="tabular-nums">{work.isbn}</span>
          </Row>
        )}
        {work.issn && (
          <Row label={w.issn}>
            <span className="tabular-nums">{work.issn}</span>
          </Row>
        )}
        {work.translatedFrom && (
          <Row label={w.translatedFrom}>{t.languages[work.translatedFrom] ?? work.translatedFrom}</Row>
        )}
        {work.url && (
          <Row label={w.online}>
            <a href={work.url} rel="noopener noreferrer" target="_blank" className="break-all">
              {work.url}
            </a>
          </Row>
        )}
      </dl>
      <p className="mt-1 border-t border-ink pt-1.5 text-small text-ink-2">
        {w.recordId} <span className="tabular-nums">{work.publicId}</span>
      </p>
    </section>
  )
}

export function WorkFiles({ work }: { work: Work }) {
  const { t } = useI18n()
  // The bucket is private: each file gets a link that works for an hour.
  const links = useAsync(() => getFileLinks(work), [work])
  const urls = links.status === 'ready' ? links.data : new Map<string, string>()

  return (
    <section aria-labelledby="work-files">
      <h2 id="work-files" className="mb-2 text-heading font-semibold">
        {t.work.files}
      </h2>
      {work.files.length === 0 ? (
        <p className="text-ink-2">{t.work.noFiles}</p>
      ) : (
        <ul>
          {work.files.map((file) => {
            const url = urls.get(file.storagePath)
            return (
              <li key={file.id} className="border-b border-rule py-2">
                <div className="flex flex-wrap items-baseline gap-x-4">
                  <span className="font-serif">{file.fileName}</span>
                  <span className="text-ink-2 tabular-nums">
                    {file.mimeType === 'application/pdf' ? t.file.pdf : t.file.image}, {formatBytes(file.sizeBytes)}
                  </span>
                  {url && (
                    <>
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        {t.work.read}
                      </a>
                      <a href={`${url}&download=${encodeURIComponent(file.fileName)}`}>{t.work.download}</a>
                    </>
                  )}
                </div>
                {file.rightsNote && <p className="mt-1 text-small text-ink-2">{file.rightsNote}</p>}
              </li>
            )
          })}
        </ul>
      )}
      {links.status === 'error' && <p className="mt-2 text-ink-2">{t.states.error}</p>}
    </section>
  )
}

/** The first citation style shown inline, with the full dialog one click away. */
export function CitationBox({ work, onOpen }: { work: Work; onOpen: () => void }) {
  const { t } = useI18n()
  const [citations, setCitations] = useState<Citations | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    buildCitations(work).then(
      (c) => !cancelled && setCitations(c),
      () => !cancelled && setFailed(true),
    )
    return () => {
      cancelled = true
    }
  }, [work])

  const first = citations?.styles[0]

  return (
    <section aria-labelledby="work-cite">
      <h2 id="work-cite" className="mb-2 text-heading font-semibold">
        {t.work.cite}
      </h2>
      <div className="max-w-measure min-h-16">
        {failed && <p>{t.cite.error}</p>}
        {!failed && !first && <p className="text-ink-2">{t.cite.loading}</p>}
        {first && (
          <>
            <p className="mb-1 text-ink-2">{first.label}</p>
            <div className="pl-6 -indent-6 font-serif text-body">
              <SafeHtml html={first.html} />
            </div>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="mt-2 rounded-sm border border-ink-2 px-3 py-1 font-semibold hover:bg-rule"
      >
        {t.cite.button}…
      </button>
    </section>
  )
}
