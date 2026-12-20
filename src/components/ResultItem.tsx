import { Link } from 'react-router'
import { useI18n } from '../lib/i18n'
import type { OtherName, Work } from '../lib/types'
import { BibEntry } from './BibEntry'

export function ResultItem({
  work,
  href,
  onCite,
  matchedName,
}: {
  work: Work
  href: string
  onCite: (work: Work) => void
  /** Set when the search matched a title in another language, so the reader sees why this work came up. */
  matchedName?: OtherName
}) {
  const { t } = useI18n()
  const pdf = work.files.find((f) => f.mimeType === 'application/pdf')

  return (
    <li className="border-b border-rule py-3">
      <BibEntry work={work} href={href} />
      {matchedName && <p className="mt-1 pl-6 text-ink-2">{t.search.matched(t.nameLang[matchedName.lang], matchedName.name)}</p>}
      <div className="mt-1 flex flex-wrap items-baseline gap-x-4 pl-6 text-ink-2">
        <span>{t.workType[work.type]}</span>
        <button
          type="button"
          onClick={() => onCite(work)}
          className="text-link underline underline-offset-[0.15em] hover:text-ink"
        >
          {t.cite.button}
        </button>
        {pdf && (
          <Link to={href} className="font-semibold no-underline hover:underline">
            [{t.file.pdf}]
          </Link>
        )}
      </div>
    </li>
  )
}
