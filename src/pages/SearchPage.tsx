import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { CitationModal } from '../components/CitationModal'
import { FilterPanel, type FacetOption, type FilterState } from '../components/FilterPanel'
import { ResultItem } from '../components/ResultItem'
import { SearchBox } from '../components/SearchBox'
import { ErrorState, LoadingRows } from '../components/States'
import { SITE_NAME } from '../config'
import { PAGE_SIZE, searchFacets, searchWorks, SORTS, type FacetCount, type SearchQuery, type Sort } from '../lib/api'
import { useI18n } from '../lib/i18n'
import { workHref } from '../lib/routes'
import type { Work, WorkType } from '../lib/types'
import { useAsync, useDocumentTitle } from '../lib/useAsync'

const WORK_TYPES: WorkType[] = [
  'book', 'edited_book', 'book_chapter', 'journal_article', 'journal', 'dictionary', 'textbook', 'dissertation', 'cd_rom',
]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// ── The address holds the whole search, so results can be bookmarked and shared ──
//   /search?q=kawabata&type=book&subject=<id>&language=English&from=1990&to=2000&file=1&sort=newest&page=2

function year(value: string | null): number | undefined {
  return value && /^\d{1,4}$/.test(value) ? Number(value) : undefined
}

function readQuery(params: URLSearchParams): SearchQuery {
  const sort = params.get('sort') as Sort
  return {
    q: params.get('q')?.trim() ?? '',
    types: params.getAll('type').filter((v): v is WorkType => WORK_TYPES.includes(v as WorkType)),
    subjects: params.getAll('subject').filter((v) => UUID.test(v)),
    languages: params.getAll('language'),
    yearFrom: year(params.get('from')),
    yearTo: year(params.get('to')),
    hasFile: params.get('file') === '1',
    sort: SORTS.includes(sort) ? sort : 'relevance',
    page: Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1),
  }
}

function writeQuery(s: SearchQuery): URLSearchParams {
  const p = new URLSearchParams()
  if (s.q) p.set('q', s.q)
  s.types.forEach((v) => p.append('type', v))
  s.subjects.forEach((v) => p.append('subject', v))
  s.languages.forEach((v) => p.append('language', v))
  if (s.yearFrom !== undefined) p.set('from', String(s.yearFrom))
  if (s.yearTo !== undefined) p.set('to', String(s.yearTo))
  if (s.hasFile) p.set('file', '1')
  if (s.sort !== 'relevance') p.set('sort', s.sort)
  if (s.page > 1) p.set('page', String(s.page))
  return p
}

const toFilters = (s: SearchQuery): FilterState => ({
  types: s.types,
  subjects: s.subjects,
  translatedFrom: s.languages,
  yearFrom: s.yearFrom?.toString() ?? '',
  yearTo: s.yearTo?.toString() ?? '',
  hasFile: s.hasFile,
})

function Pagination({ query, total }: { query: SearchQuery; total: number }) {
  const { t } = useI18n()
  const pages = Math.ceil(total / PAGE_SIZE)
  if (pages <= 1) return null
  const href = (page: number) => `?${writeQuery({ ...query, page })}`
  const current = Math.min(query.page, pages)
  const shown = [...new Set([1, current - 2, current - 1, current, current + 1, current + 2, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b)

  return (
    <nav aria-label={t.search.page(current)} className="mt-4 flex flex-wrap items-baseline gap-x-3 tabular-nums">
      {current > 1 ? <Link to={href(current - 1)}>{t.search.previous}</Link> : <span className="text-ink-2">{t.search.previous}</span>}
      {shown.map((n, i) => (
        <span key={n} className="flex gap-x-3">
          {i > 0 && n - shown[i - 1] > 1 && <span className="text-ink-2">…</span>}
          {n === current ? (
            <span aria-current="page" className="font-semibold">
              {n}
            </span>
          ) : (
            <Link to={href(n)} aria-label={t.search.page(n)}>
              {n}
            </Link>
          )}
        </span>
      ))}
      {current < pages ? <Link to={href(current + 1)}>{t.search.next}</Link> : <span className="text-ink-2">{t.search.next}</span>}
    </nav>
  )
}

export function SearchPage() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const query = readQuery(params)
  const key = writeQuery(query).toString()
  const filterKey = writeQuery({ ...query, sort: 'relevance', page: 1 }).toString()
  const [text, setText] = useState(query.q)
  const [citing, setCiting] = useState<Work | null>(null)
  const drawerRef = useRef<HTMLDialogElement>(null)
  const subjectNames = useRef(new Map<string, string>())

  useEffect(() => setText(query.q), [query.q])
  useDocumentTitle(query.q ? `“${query.q}”` : t.nav.search, SITE_NAME)

  // A short wait, so typing a year sends one request rather than one per digit.
  const results = useAsync(() => searchWorks(query), [key], 250)
  const facets = useAsync(() => searchFacets(query), [filterKey], 250)

  const go = (next: SearchQuery, replace = false) => setParams(writeQuery(next), { replace })
  const setFilters = (f: FilterState) => {
    const typingYear = f.yearFrom !== toFilters(query).yearFrom || f.yearTo !== toFilters(query).yearTo
    go(
      {
        ...query,
        types: f.types as WorkType[],
        subjects: f.subjects,
        languages: f.translatedFrom,
        yearFrom: year(f.yearFrom),
        yearTo: year(f.yearTo),
        hasFile: f.hasFile,
        page: 1,
      },
      typingYear,
    )
  }

  // Keep the last counts on screen while new ones load, so the panel does not flicker.
  const lastFacets = useRef<typeof facets>(facets)
  if (facets.status === 'ready') lastFacets.current = facets
  const facetData = lastFacets.current.status === 'ready' ? lastFacets.current.data : undefined
  facetData?.subjects.forEach((s) => subjectNames.current.set(s.value, s.label))

  // A chosen option stays listed even when the other filters leave it with no works, so it can be unticked.
  const withChosen = (options: FacetOption[], chosen: string[], label: (v: string) => string) => [
    ...options,
    ...chosen.filter((v) => !options.some((o) => o.value === v)).map((v) => ({ value: v, label: label(v), count: 0 })),
  ]
  const asOptions = (list: FacetCount[] | undefined, label: (f: FacetCount) => string) =>
    (list ?? []).map((f) => ({ value: f.value, label: label(f), count: f.count }))
  const typeOptions = withChosen(
    asOptions(facetData?.types, (f) => t.workType[f.value as WorkType] ?? f.value),
    query.types,
    (v) => t.workType[v as WorkType],
  )
  const subjectOptions = withChosen(
    asOptions(facetData?.subjects, (f) => f.label),
    query.subjects,
    (v) => subjectNames.current.get(v) ?? '…',
  )
  const languageOptions = withChosen(
    asOptions(facetData?.languages, (f) => t.languages[f.value] ?? f.value),
    query.languages,
    (v) => t.languages[v] ?? v,
  )

  const panel = (
    <FilterPanel
      filters={toFilters(query)}
      onChange={setFilters}
      typeOptions={typeOptions}
      subjectOptions={subjectOptions}
      languageOptions={languageOptions}
      firstYear={facetData?.firstYear}
      lastYear={facetData?.lastYear}
    />
  )
  const activeCount =
    query.types.length + query.subjects.length + query.languages.length + (query.hasFile ? 1 : 0) +
    (query.yearFrom !== undefined || query.yearTo !== undefined ? 1 : 0)

  const total = results.status === 'ready' ? results.data.total : 0
  const from = (query.page - 1) * PAGE_SIZE + 1

  return (
    <div>
      <h1 className="sr-only">{t.nav.search}</h1>
      <SearchBox value={text} onChange={setText} onSubmit={(q) => go({ ...query, q, page: 1 })} />

      <div className="mt-6 grid gap-8 md:grid-cols-[15rem_1fr]">
        <aside aria-label={t.filters.title} className="max-md:hidden">
          <h2 className="mb-2 font-semibold">{t.filters.title}</h2>
          {panel}
        </aside>

        <dialog
          ref={drawerRef}
          aria-label={t.filters.title}
          className="m-0 h-dvh max-h-none w-[min(22rem,100vw)] max-w-none border-r border-ink bg-paper p-0 text-ink shadow-modal"
        >
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
            <h2 className="text-heading font-semibold">{t.filters.title}</h2>
            <button
              type="button"
              aria-label={t.filters.close}
              onClick={() => drawerRef.current?.close()}
              className="-mr-2 px-2 text-heading leading-none text-ink-2 hover:text-ink"
            >
              ×
            </button>
          </div>
          <div className="px-4 py-2">{panel}</div>
          <div className="sticky bottom-0 border-t border-rule bg-paper px-4 py-3">
            <button
              type="button"
              onClick={() => drawerRef.current?.close()}
              className="w-full rounded-sm bg-ink py-2 font-semibold text-paper hover:bg-ink-2"
            >
              {t.filters.apply}
              {results.status === 'ready' && <span className="tabular-nums"> ({total})</span>}
            </button>
          </div>
        </dialog>

        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-ink pb-2">
            <p className="min-h-[1.45em] tabular-nums text-ink-2" aria-live="polite">
              {results.status === 'ready' && total > 0 && t.search.results(from, Math.min(from + PAGE_SIZE - 1, total), total)}
              {results.status === 'loading' && t.search.loading}
            </p>
            <div className="flex items-baseline gap-4">
              <button
                type="button"
                onClick={() => drawerRef.current?.showModal()}
                className="rounded-sm border border-ink-2 px-3 py-1 font-semibold md:hidden"
              >
                {t.filters.show}
                {activeCount > 0 && <span className="tabular-nums"> ({activeCount})</span>}
              </button>
              <label className="flex items-baseline gap-2">
                <span className="text-ink-2">{t.search.sortBy}</span>
                <select
                  value={query.sort}
                  onChange={(e) => go({ ...query, sort: e.target.value as Sort, page: 1 })}
                  className="rounded-sm border border-ink-2 bg-paper px-1 py-0.5"
                >
                  {SORTS.map((s) => (
                    <option key={s} value={s}>
                      {t.search.sort[s]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {results.status === 'loading' && <LoadingRows />}
          {results.status === 'error' && <ErrorState problem={results.problem} message={t.search.error} onRetry={results.retry} />}
          {results.status === 'ready' && total === 0 && (
            <div className="max-w-measure py-6">
              <p className="font-serif text-body">{query.q ? t.search.empty(query.q) : t.search.emptyFiltered}</p>
              <p className="mt-2 text-ink-2">{t.search.emptyHint}</p>
            </div>
          )}
          {results.status === 'ready' && total > 0 && (
            <>
              <ol>
                {results.data.results.map(({ work, matched }) => (
                  <ResultItem key={work.id} work={work} href={workHref(work)} onCite={setCiting} matchedName={matched} />
                ))}
              </ol>
              <Pagination query={query} total={total} />
            </>
          )}
        </div>
      </div>

      {citing && <CitationModal work={citing} onClose={() => setCiting(null)} />}
    </div>
  )
}
