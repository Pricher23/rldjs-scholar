import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { SearchBox } from '../components/SearchBox'
import { DATABASE_NAME, SITE_NAME } from '../config'
import { searchFacets, type FacetCount } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { subjectHref, typeHref } from '../lib/routes'
import type { WorkType } from '../lib/types'
import { useAsync, useDocumentTitle } from '../lib/useAsync'

function CountList({ title, items }: { title: string; items: { label: string; href: string; count: number }[] }) {
  return (
    <div>
      <h2 className="mb-1 font-semibold">{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.href} className="flex items-baseline justify-between gap-4 border-b border-rule py-1">
            <Link to={item.href}>{item.label}</Link>
            <span className="text-ink-2 tabular-nums">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function HomePage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  useDocumentTitle(undefined, SITE_NAME)
  const facets = useAsync(() => searchFacets({ q: '', types: [], subjects: [], languages: [], hasFile: false }), [])

  const stats = facets.status === 'ready' ? facets.data : undefined
  const total = stats?.types.reduce((sum, f) => sum + f.count, 0)
  const typeItems = (list: FacetCount[]) =>
    list.map((f) => ({ label: t.workType[f.value as WorkType] ?? f.value, href: typeHref(f.value), count: f.count }))
  const subjectItems = (list: FacetCount[]) => list.slice(0, 8).map((f) => ({ label: f.label, href: subjectHref(f.value), count: f.count }))

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_16rem]">
      <div>
        <h1 className="sr-only">{SITE_NAME}</h1>
        <SearchBox value={query} onChange={setQuery} onSubmit={(q) => navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')} />
        <div className="mt-8 max-w-measure space-y-3 font-serif text-body">
          <p>
            <i lang="en">{DATABASE_NAME}</i> {t.home.intro[0]}
          </p>
          <p>{t.home.intro[1]}</p>
          <p className="min-h-[1.45em] font-sans text-ui text-ink-2 tabular-nums">
            {facets.status === 'error' && (
              <>
                {facets.problem === 'offline' ? t.states.offline : t.states.homeCounts}{' '}
                <button type="button" onClick={facets.retry} className="underline">
                  {t.states.retry}
                </button>
              </>
            )}
            {stats && total !== undefined && (
              <>
                {t.home.records(total)}
                {stats.firstYear && stats.lastYear && ` · ${stats.firstYear}–${stats.lastYear}`}
                {' · '}
                <Link to="/search">{t.home.browseAll}</Link>
              </>
            )}
          </p>
        </div>
      </div>
      {stats && (
        <div className="space-y-6">
          <CountList title={t.home.byType} items={typeItems(stats.types)} />
          <CountList title={t.home.bySubject} items={subjectItems(stats.subjects)} />
        </div>
      )}
    </div>
  )
}
