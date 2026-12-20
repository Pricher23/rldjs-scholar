import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { enDash, peopleWithRole } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { STANDALONE_TYPES, type Person, type Role, type Work } from '../lib/types'
import { PersonName } from './PersonName'

function names(people: Person[], and: string, inverted: boolean): ReactNode {
  return people.map((p, i) => (
    <Fragment key={p.id}>
      {i > 0 && (i === people.length - 1 ? ` ${and} ` : ', ')}
      <PersonName person={p} inverted={inverted && i === 0} />
    </Fragment>
  ))
}

/** Adds a full stop unless the text already ends in punctuation. */
function stop(text: string): string {
  return /[.?!…]$/.test(text) ? '' : '.'
}

/**
 * One work as a bibliography entry, with a hanging indent:
 * Author. Year. Title. Translated by …. In Book, edited by …, pp. …. Place: Publisher. (Series n.)
 */
export function BibEntry({
  work,
  href,
  showYear = true,
  omitPersonId,
}: {
  work: Work
  href: string
  showYear?: boolean
  /** On a person's own page, leaves out "Translated by <that person>" and the like. */
  omitPersonId?: string
}) {
  const { t } = useI18n()
  const e = t.entry
  const withRole = (role: Role) => peopleWithRole(work, role).filter((p) => p.id !== omitPersonId)
  const authors = withRole('author')
  const translators = withRole('translator')
  const editors = withRole('editor')
  const containerEditors = withRole('container_editor')
  const standalone = STANDALONE_TYPES.has(work.type)

  const title = (
    <Link to={href} lang="ro" className={standalone ? 'italic' : undefined}>
      {standalone ? work.title : `${e.openQuote}${work.title}${e.closeQuote}`}
    </Link>
  )
  const year = work.year ? String(work.year) : (work.yearNote ?? e.noDate)
  // A journal's city adds nothing to an article reference, so articles show no imprint.
  const imprint = work.type === 'journal_article' ? '' : [work.place, work.publisher].filter(Boolean).join(': ')

  return (
    <p className="max-w-measure pl-6 -indent-6 font-serif text-body">
      {authors.length > 0 && <>{names(authors, e.and, true)}. </>}
      {showYear && <span className="tabular-nums">{enDash(year)}. </span>}
      {title}
      {standalone ? stop(work.title) : '.'}{' '}
      {translators.length > 0 && <>{e.translatedBy} {names(translators, e.and, false)}. </>}
      {editors.length > 0 && <>{e.editedBy} {names(editors, e.and, false)}. </>}
      {work.type === 'book_chapter' && work.containerTitle && (
        <>
          {e.in} <i>{work.containerTitle}</i>
          {containerEditors.length > 0 && <>, {e.editedByInline} {names(containerEditors, e.and, false)}</>}
          {work.pageRange && `, ${e.pp} ${enDash(work.pageRange)}`}.{' '}
        </>
      )}
      {work.type === 'journal_article' && work.containerTitle && (
        <>
          <i>{work.containerTitle}</i>
          {work.issue && ` ${e.no} ${enDash(work.issue)}`}
          {work.pageRange && `: ${enDash(work.pageRange)}`}.{' '}
        </>
      )}
      {imprint && <>{imprint}. </>}
      {work.series && <>({work.series}{work.seriesNumber && `, ${work.seriesNumber}`})</>}
    </p>
  )
}
