import { useI18n } from '../lib/i18n'
import type { Work } from '../lib/types'
import { BibEntry } from './BibEntry'

export function ResultItem({ work, href, onCite }: { work: Work; href: string; onCite: (work: Work) => void }) {
  const { t } = useI18n()
  const pdf = work.files.find((f) => f.mimeType === 'application/pdf')

  return (
    <li className="border-b border-rule py-3">
      <BibEntry work={work} href={href} />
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
          <a href={href} className="font-semibold no-underline hover:underline">
            [{t.file.pdf}]
          </a>
        )}
      </div>
    </li>
  )
}
