import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BibEntry } from '../components/BibEntry'
import { CitationModal } from '../components/CitationModal'
import { EMPTY_FILTERS, FilterPanel, type FacetOption, type FilterState } from '../components/FilterPanel'
import { PersonName } from '../components/PersonName'
import { ResultItem } from '../components/ResultItem'
import { SearchBox } from '../components/SearchBox'
import { SiteHeader } from '../components/SiteHeader'
import { CitationBox, OriginalWorks, WorkDataBlock, WorkFiles } from '../components/WorkDetails'
import { DATABASE_NAME, SITE_NAME } from '../config'
import { lifeDates } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { Work } from '../lib/types'
import {
  CIONCA_TRANSLATIONS,
  meijin,
  LANGUAGE_COUNTS,
  SAMPLE_WORK,
  SAMPLE_WORKS,
  STATS,
  SUBJECT_COUNTS,
  TYPE_COUNTS,
  stancaCionca,
} from './sampleData'

const LANGUAGE_NAMES: Record<string, { en: string; ro: string }> = {
  English: { en: 'English', ro: 'engleză' },
  German: { en: 'German', ro: 'germană' },
  Russian: { en: 'Russian', ro: 'rusă' },
  French: { en: 'French', ro: 'franceză' },
}

const workHref = (w: Work) => `#work-${w.publicId}`
const personHref = (id: string) => `#person-${id}`

// ── Specimen chrome (not part of the real site) ──────────────────────────────

function SpecimenSection({ id, number, title, note, children }: { id: string; number: number; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="border-t-4 border-double border-ink pt-4 pb-14">
      <div className="mb-6">
        <h2 id={`${id}-h`} className="text-ui font-semibold text-ink-2">
          § {number}. {title}
        </h2>
        {note && <p className="mt-1 max-w-measure text-ink-2">{note}</p>}
      </div>
      {children}
    </section>
  )
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex flex-wrap items-baseline gap-x-3">
      <legend className="float-left mr-2 text-ink-2">{label}</legend>
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-baseline gap-1.5">
          <input type="radio" checked={value === o.value} onChange={() => onChange(o.value)} className="translate-y-px accent-ink" />
          {o.label}
        </label>
      ))}
    </fieldset>
  )
}

// ── Contrast check for the token table ───────────────────────────────────────

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const TOKENS = [
  { name: 'paper', use: 'Background' },
  { name: 'ink', use: 'Text' },
  { name: 'ink-2', use: 'Secondary text (metadata)' },
  { name: 'rule', use: 'Hairlines and borders' },
  { name: 'link', use: 'Links (underlined)' },
  { name: 'link-visited', use: 'Visited links' },
  { name: 'seal', use: 'Logo mark and active filter marker only' },
]

function TokenTable() {
  const [values, setValues] = useState<Record<string, string>>({})
  useEffect(() => {
    const style = getComputedStyle(document.documentElement)
    setValues(Object.fromEntries(TOKENS.map((t) => [t.name, style.getPropertyValue(`--color-${t.name}`).trim()])))
  }, [])
  const paper = values.paper

  return (
    <table className="w-full max-w-3xl border-collapse text-left">
      <thead>
        <tr className="border-b border-ink">
          <th className="py-1 pr-4 font-semibold">Token</th>
          <th className="py-1 pr-4 font-semibold">Value</th>
          <th className="py-1 pr-4 font-semibold">On paper</th>
          <th className="py-1 font-semibold">Use</th>
        </tr>
      </thead>
      <tbody>
        {TOKENS.map((t) => {
          const v = values[t.name]
          const ratio = v && paper && /^#[0-9a-f]{6}$/i.test(v) ? contrast(v, paper) : undefined
          return (
            <tr key={t.name} className="border-b border-rule">
              <td className="py-1.5 pr-4">
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className="inline-block size-4 border border-ink-2" style={{ backgroundColor: `var(--color-${t.name})` }} />
                  <code>{t.name}</code>
                </span>
              </td>
              <td className="py-1.5 pr-4 tabular-nums">
                <code>{v}</code>
              </td>
              <td className="py-1.5 pr-4 tabular-nums">{t.name === 'paper' || !ratio ? '–' : `${ratio.toFixed(1)}:1`}</td>
              <td className="py-1.5">{t.use}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

// ── Page sections, as they will appear on the site ──────────────────────────

function HomeSample() {
  const { t, lang } = useI18n()
  const [query, setQuery] = useState('')
  return (
    <div className="grid gap-10 md:grid-cols-[1fr_16rem]">
      <div>
        <SearchBox value={query} onChange={setQuery} onSubmit={() => undefined} />
        <div className="mt-8 max-w-measure space-y-3 font-serif text-body">
          {lang === 'en' ? (
            <>
              <p>
                The <i>{DATABASE_NAME}</i> lists Japanese literature and Japanese studies published in Romanian: translations, studies, textbooks, dictionaries and
                journal articles.
              </p>
              <p>Each record gives the Romanian edition and, where known, the original Japanese title. Some records include the text itself.</p>
            </>
          ) : (
            <>
              <p>
                <i>{DATABASE_NAME}</i> cuprinde literatura japoneză și studiile despre Japonia publicate în limba română: traduceri, studii, manuale, dicționare și
                articole de revistă.
              </p>
              <p>Fiecare înregistrare prezintă ediția românească și, acolo unde se cunoaște, titlul original japonez. Unele înregistrări includ și textul.</p>
            </>
          )}
          <p className="font-sans text-ui text-ink-2 tabular-nums">
            {STATS.records} {lang === 'en' ? 'records' : 'înregistrări'} · {STATS.firstYear}–{STATS.lastYear}
          </p>
        </div>
      </div>
      <div className="space-y-6">
        <div>
          <h3 className="mb-1 font-semibold">{t.filters.type}</h3>
          <ul>
            {TYPE_COUNTS.slice(0, 5).map((o) => (
              <li key={o.value} className="flex items-baseline justify-between border-b border-rule py-1">
                <a href="#search">{t.workType[o.value]}</a>
                <span className="text-ink-2 tabular-nums">{o.count}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="mb-1 font-semibold">{t.filters.subject}</h3>
          <ul>
            {SUBJECT_COUNTS.slice(0, 6).map((o) => (
              <li key={o.value} className="flex items-baseline justify-between border-b border-rule py-1">
                <a href="#search">{o.value}</a>
                <span className="text-ink-2 tabular-nums">{o.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

type ListState = 'results' | 'loading' | 'empty' | 'error'

function LoadingRows() {
  // Static placeholders the height of real rows, so nothing moves when results arrive.
  return (
    <ul aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="border-b border-rule py-3">
          <div className="h-[1.55em] w-11/12 bg-rule/60 font-serif text-body" />
          <div className="mt-1 h-[1.55em] w-2/3 bg-rule/60 font-serif text-body" />
          <div className="mt-1 ml-6 h-[1.45em] w-40 bg-rule/40" />
        </li>
      ))}
    </ul>
  )
}

function SearchSample({ state, onCite }: { state: ListState; onCite: (w: Work) => void }) {
  const { t, lang } = useI18n()
  const [query, setQuery] = useState('kawabata')
  const [filters, setFilters] = useState<FilterState>({ ...EMPTY_FILTERS, types: ['book'] })
  const drawerRef = useRef<HTMLDialogElement>(null)

  const typeOptions: FacetOption[] = TYPE_COUNTS.map((o) => ({ value: o.value, label: t.workType[o.value], count: o.count }))
  const subjectOptions: FacetOption[] = SUBJECT_COUNTS.map((o) => ({ ...o, label: o.value }))
  const languageOptions: FacetOption[] = LANGUAGE_COUNTS.map((o) => ({ ...o, label: LANGUAGE_NAMES[o.value][lang] }))
  const panel = (
    <FilterPanel filters={filters} onChange={setFilters} typeOptions={typeOptions} subjectOptions={subjectOptions} languageOptions={languageOptions} />
  )
  const activeCount = filters.types.length + filters.subjects.length + filters.translatedFrom.length + (filters.hasFile ? 1 : 0) + (filters.yearFrom || filters.yearTo ? 1 : 0)

  return (
    <div>
      <SearchBox value={query} onChange={setQuery} onSubmit={() => undefined} />

      <div className="mt-6 grid gap-8 md:grid-cols-[15rem_1fr]">
        <aside aria-label={t.filters.title} className="max-md:hidden">
          <h3 className="mb-2 font-semibold">{t.filters.title}</h3>
          {panel}
        </aside>

        <dialog
          ref={drawerRef}
          aria-label={t.filters.title}
          className="m-0 h-dvh max-h-none w-[min(22rem,100vw)] max-w-none border-r border-ink bg-paper p-0 text-ink shadow-modal"
        >
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
            <h3 className="text-heading font-semibold">{t.filters.title}</h3>
            <button type="button" aria-label={t.filters.close} onClick={() => drawerRef.current?.close()} className="-mr-2 px-2 text-heading leading-none text-ink-2 hover:text-ink">
              ×
            </button>
          </div>
          <div className="px-4 py-2">{panel}</div>
          <div className="sticky bottom-0 border-t border-rule bg-paper px-4 py-3">
            <button type="button" onClick={() => drawerRef.current?.close()} className="w-full rounded-sm bg-ink py-2 font-semibold text-paper hover:bg-ink-2">
              {t.filters.apply}
            </button>
          </div>
        </dialog>

        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-ink pb-2">
            <p className="tabular-nums text-ink-2" aria-live="polite">
              {state === 'results' && t.search.results(1, SAMPLE_WORKS.length, 47)}
              {state === 'loading' && t.search.loading}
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
                <select className="rounded-sm border border-ink-2 bg-paper px-1 py-0.5">
                  <option>{t.search.sort.relevance}</option>
                  <option>{t.search.sort.newest}</option>
                  <option>{t.search.sort.oldest}</option>
                  <option>{t.search.sort.title}</option>
                </select>
              </label>
            </div>
          </div>

          {state === 'results' && (
            <>
              <ol>
                {SAMPLE_WORKS.map((w) => (
                  <ResultItem key={w.publicId} work={w} href={workHref(w)} onCite={onCite} />
                ))}
              </ol>
              <nav aria-label={t.search.page(1)} className="mt-4 flex flex-wrap items-baseline gap-x-3 tabular-nums">
                <span className="text-ink-2">{t.search.previous}</span>
                <span aria-current="page" className="font-semibold">
                  1
                </span>
                <a href="#search">2</a>
                <a href="#search">3</a>
                <span className="text-ink-2">…</span>
                <a href="#search">15</a>
                <a href="#search">{t.search.next}</a>
              </nav>
            </>
          )}
          {state === 'loading' && <LoadingRows />}
          {state === 'empty' && (
            <div className="max-w-measure py-6">
              <p className="font-serif text-body">{t.search.empty('kawabta yasunri tokio')}</p>
              <p className="mt-2 text-ink-2">{t.search.emptyHint}</p>
            </div>
          )}
          {state === 'error' && (
            <div role="alert" className="max-w-measure py-6">
              <p className="font-serif text-body">{t.search.error}</p>
              <button type="button" className="mt-3 rounded-sm border border-ink-2 px-3 py-1 font-semibold hover:bg-rule">
                {t.search.retry}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const OTHER_MEIJIN_EDITIONS = SAMPLE_WORKS.filter((w) => w.originals.includes(meijin))

/** A reader who only knows the English title still finds the Romanian editions. */
function OtherLanguageSearchSample({ onCite }: { onCite: (w: Work) => void }) {
  const { t } = useI18n()
  const [query, setQuery] = useState('the master of go')
  const english = meijin.otherTitles.find((n) => n.lang === 'en')
  const found = [SAMPLE_WORK, ...OTHER_MEIJIN_EDITIONS]
  return (
    <div>
      <SearchBox value={query} onChange={setQuery} onSubmit={() => undefined} />
      <p className="mt-6 border-b border-ink pb-2 tabular-nums text-ink-2">{t.search.results(1, found.length, found.length)}</p>
      <ol>
        {found.map((w) => (
          <ResultItem key={w.publicId} work={w} href={workHref(w)} onCite={onCite} matchedName={english} />
        ))}
      </ol>
    </div>
  )
}

function WorkSample({ onCite }: { onCite: (w: Work) => void }) {
  const { t, lang } = useI18n()
  const w = SAMPLE_WORK
  return (
    <article className="max-w-3xl">
      <p className="text-ink-2">{t.workType[w.type]}</p>
      <h1 className="mt-1 max-w-measure font-serif text-title font-semibold">{w.title}</h1>
      <OriginalWorks work={w} />

      <div className="mt-6">
        <WorkDataBlock work={w} personHref={personHref} />
      </div>

      {w.notes && (
        <section aria-labelledby="work-notes" className="mt-8">
          <h2 id="work-notes" className="mb-2 text-heading font-semibold">
            {t.work.notes}
          </h2>
          <p lang="en" className="max-w-measure font-serif text-body">
            {w.notes}
          </p>
        </section>
      )}

      <section aria-labelledby="work-subjects" className="mt-8">
        <h2 id="work-subjects" className="mb-2 text-heading font-semibold">
          {t.work.subjects}
        </h2>
        <ul className="flex flex-wrap gap-x-4">
          {w.subjects.map((s) => (
            <li key={s}>
              <a href="#search">{s}</a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="work-editions" className="mt-8">
        <h2 id="work-editions" className="mb-1 text-heading font-semibold">
          {t.work.otherEditions}
        </h2>
        <ul>
          {OTHER_MEIJIN_EDITIONS.map((other) => (
            <li key={other.publicId} className="border-b border-rule py-2">
              <BibEntry work={other} href={workHref(other)} />
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8">
        <WorkFiles work={w} />
      </div>

      <section aria-labelledby="work-copy" className="mt-8 max-w-measure border-l-2 border-ink pl-4">
        <h2 id="work-copy" className="mb-1 text-heading font-semibold">
          {t.work.howToGet}
        </h2>
        <p className="font-serif text-body">
          {lang === 'en'
            ? 'This text is written by the teacher in Site settings. For example: the book can be consulted at the department library on request. Write to the address on the About page.'
            : 'Acest text este scris de profesor în Setările site-ului. De exemplu: cartea poate fi consultată la biblioteca departamentului, la cerere. Scrieți la adresa din pagina Despre.'}
        </p>
      </section>

      <div className="mt-8">
        <CitationBox work={w} onOpen={() => onCite(w)} />
      </div>
    </article>
  )
}

function PersonSample() {
  const { t, lang } = useI18n()
  const p = stancaCionca
  const works = [...CIONCA_TRANSLATIONS].sort((a, b) => (a.year ?? 0) - (b.year ?? 0))
  return (
    <article className="max-w-3xl">
      <h1 className="font-serif text-title font-semibold">
        <PersonName person={p} />
      </h1>
      {lifeDates(p) && <p className="text-ink-2 tabular-nums">{lifeDates(p)}</p>}
      <p className="mt-1 text-ink-2 tabular-nums">
        {lang === 'en' ? `${works.length} works` : `${works.length} lucrări`}
      </p>

      <section aria-labelledby="person-translator" className="mt-6">
        <h2 id="person-translator" className="mb-1 border-b border-ink pb-1 text-heading font-semibold">
          {t.role.translator} <span className="font-normal text-ink-2 tabular-nums">({works.length})</span>
        </h2>
        <ol>
          {works.map((w) => (
            <li key={w.publicId} className="grid grid-cols-[3.5rem_1fr] gap-x-3 border-b border-rule py-2 font-serif text-body">
              <span className="tabular-nums text-ink-2">{w.year}</span>
              <BibEntry work={w} href={workHref(w)} showYear={false} omitPersonId={p.id} />
            </li>
          ))}
        </ol>
      </section>
    </article>
  )
}

function TypeSample() {
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
          <span className="text-ink-2">Page title, 28 px</span>
          <p className="font-serif text-title font-semibold">Însemnări de căpătâi</p>
        </div>
        <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
          <span className="text-ink-2">Heading, 20 px</span>
          <p className="text-heading font-semibold">How to get a copy</p>
        </div>
        <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
          <span className="text-ink-2">Body, 17 px serif</span>
          <p className="max-w-measure font-serif text-body">
            Fiecare înregistrare prezintă ediția românească și, acolo unde se cunoaște, titlul original japonez. Romanian comma-below letters: ș ț Ș Ț ă â î. Macrons in
            romanized Japanese: Kōbō, Shūsaku, Jun’ichirō, Makura no sōshi.
          </p>
        </div>
        <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
          <span className="text-ink-2">UI, 15 px sans</span>
          <p>Publication type · Year · Translated from · Sort by relevance</p>
        </div>
        <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
          <span className="text-ink-2">Small, 13 px</span>
          <p className="text-small text-ink-2">Citations are in English. Check them against your style guide.</p>
        </div>
      </div>

      <div className="space-y-2 border-t border-rule pt-4">
        <p className="text-ink-2">Japanese script (system Mincho first, then Noto Serif JP, only when needed)</p>
        <p lang="ja" className="font-serif text-title">
          砂の女　雪国　枕草子　金閣寺
        </p>
        <p className="max-w-measure font-serif text-body">
          Quotes in Romanian: „Femeia nisipurilor”. Quotes in English: “Femeia nisipurilor”. Page ranges with an en dash: 151–204. Years in tabular figures:
        </p>
        <ul className="font-serif text-body tabular-nums">
          <li>1968</li>
          <li>1977</li>
          <li>2010</li>
        </ul>
      </div>
    </div>
  )
}

// ── The specimen page ────────────────────────────────────────────────────────

const SECTIONS = [
  ['home', 'Homepage'],
  ['search', 'Search results'],
  ['other-names', 'Other-language titles'],
  ['work', 'Work page'],
  ['person', 'Person page'],
  ['tokens', 'Colors'],
  ['type', 'Type'],
] as const

export function Specimen() {
  const [citing, setCiting] = useState<Work | null>(null)
  const [listState, setListState] = useState<ListState>('results')

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <div className="border-b border-rule">
        <div className="mx-auto max-w-6xl space-y-2 px-4 py-3">
          <p>
            <strong>Design specimen, draft.</strong> A mock-up of every part of the site on one page, for review on phone and desktop. Nothing is connected to a
            database yet. Entries are real records from the spreadsheet, with diacritics restored by hand.
          </p>
          <nav aria-label="Specimen sections">
            <ul className="flex flex-wrap gap-x-4">
              {SECTIONS.map(([id, label], i) => (
                <li key={id}>
                  <a href={`#${id}`}>
                    § {i + 1}. {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex flex-wrap gap-x-8 gap-y-2">
            <Choice
              label="Results state:"
              value={listState}
              onChange={setListState}
              options={[
                { value: 'results', label: 'Results' },
                { value: 'loading', label: 'Loading' },
                { value: 'empty', label: 'Empty' },
                { value: 'error', label: 'Error' },
              ]}
            />
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 pt-8">
        <SpecimenSection id="home" number={1} title="Homepage" note="No hero. The search box, a plain description in the teacher's voice, real counts, and ways to browse.">
          <HomeSample />
        </SpecimenSection>

        <SpecimenSection
          id="search"
          number={2}
          title="Search results"
          note="Entries with a hanging indent, 20 per page. Below 768 px the filters move into a drawer. The vermilion bar marks an active filter. Press Cite on any entry for the citation dialog."
        >
          <SearchSample state={listState} onCite={setCiting} />
        </SpecimenSection>

        <SpecimenSection
          id="other-names"
          number={3}
          title="Searching by a title in another language"
          note="The teacher adds other titles once, on the Japanese original (here the English title and the Japanese script of Meijin). Every Romanian edition of it is then found by those titles, and the result says which title matched."
        >
          <OtherLanguageSearchSample onCite={setCiting} />
        </SpecimenSection>

        <SpecimenSection id="work" number={4} title="Work page" note="The data block takes its idea from the okuzuke, the colophon page of a Japanese book.">
          <WorkSample onCite={setCiting} />
        </SpecimenSection>

        <SpecimenSection id="person" number={5} title="Person page" note="Works grouped by role, with the year in its own column.">
          <PersonSample />
        </SpecimenSection>

        <SpecimenSection id="tokens" number={6} title="Colors" note="Contrast is measured against paper. Text needs at least 4.5:1. Rule is for hairlines only, never for text or input borders.">
          <TokenTable />
        </SpecimenSection>

        <SpecimenSection id="type" number={7} title="Type" note="Source Serif 4 for content, Source Sans 3 for the interface, both self-hosted.">
          <TypeSample />
        </SpecimenSection>
      </main>

      <footer className="border-t border-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 px-4 py-4 text-ink-2">
          <span>{SITE_NAME}</span>
          <a href="#about">About</a>
        </div>
      </footer>

      {citing && <CitationModal work={citing} onClose={() => setCiting(null)} />}
    </div>
  )
}
