import { useId, useState } from 'react'
import { useI18n } from '../lib/i18n'

export interface FacetOption {
  value: string
  label: string
  count: number
}

export interface FilterState {
  types: string[]
  subjects: string[]
  translatedFrom: string[]
  yearFrom: string
  yearTo: string
  hasFile: boolean
}

export const EMPTY_FILTERS: FilterState = {
  types: [],
  subjects: [],
  translatedFrom: [],
  yearFrom: '',
  yearTo: '',
  hasFile: false,
}

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

function Facet({
  legend,
  options,
  selected,
  onChange,
  limit,
}: {
  legend: string
  options: FacetOption[]
  selected: string[]
  onChange: (next: string[]) => void
  /** Show only this many at first (chosen ones always show), with a button for the rest. */
  limit?: number
}) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(false)
  if (options.length === 0) return null
  const collapsible = limit !== undefined && options.length > limit + 2
  const shown =
    collapsible && !expanded ? options.filter((o, i) => i < limit || selected.includes(o.value)) : options

  return (
    <fieldset className="border-t border-rule pt-3 pb-4">
      <legend className="float-left mb-2 w-full font-semibold">{legend}</legend>
      <ul className="clear-left space-y-0.5">
        {shown.map((option) => {
          const checked = selected.includes(option.value)
          return (
            <li key={option.value}>
              <label
                className={`-ml-2.5 flex cursor-pointer items-baseline gap-2 border-l-2 pl-2 ${
                  checked ? 'border-seal' : 'border-transparent'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onChange(toggle(selected, option.value))}
                  className="translate-y-px accent-ink"
                />
                <span className={checked ? 'font-semibold' : undefined}>{option.label}</span>
                <span className="ml-auto text-ink-2 tabular-nums">{option.count}</span>
              </label>
            </li>
          )
        })}
      </ul>
      {collapsible && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="mt-1 text-link underline underline-offset-[0.15em] hover:text-ink"
        >
          {expanded ? t.filters.showFewer : t.filters.showAll(options.length)}
        </button>
      )}
    </fieldset>
  )
}

export function FilterPanel({
  filters,
  onChange,
  typeOptions,
  subjectOptions,
  languageOptions,
  firstYear,
  lastYear,
}: {
  filters: FilterState
  onChange: (next: FilterState) => void
  typeOptions: FacetOption[]
  subjectOptions: FacetOption[]
  languageOptions: FacetOption[]
  firstYear?: number
  lastYear?: number
}) {
  const { t } = useI18n()
  const id = useId()
  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch })
  const inputClass = 'w-full rounded-sm border border-ink-2 bg-paper px-2 py-1 tabular-nums'

  return (
    <div>
      <Facet legend={t.filters.type} options={typeOptions} selected={filters.types} onChange={(types) => set({ types })} />

      <fieldset className="border-t border-rule pt-3 pb-4">
        <legend className="float-left mb-2 w-full font-semibold">{t.filters.year}</legend>
        <div className="clear-left grid grid-cols-2 gap-3">
          <div>
            <label htmlFor={`${id}-from`} className="block text-ink-2">
              {t.filters.yearFrom}
            </label>
            <input
              id={`${id}-from`}
              inputMode="numeric"
              maxLength={4}
              placeholder={firstYear ? String(firstYear) : undefined}
              value={filters.yearFrom}
              onChange={(e) => set({ yearFrom: e.target.value.replace(/\D/g, '') })}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${id}-to`} className="block text-ink-2">
              {t.filters.yearTo}
            </label>
            <input
              id={`${id}-to`}
              inputMode="numeric"
              maxLength={4}
              placeholder={lastYear ? String(lastYear) : undefined}
              value={filters.yearTo}
              onChange={(e) => set({ yearTo: e.target.value.replace(/\D/g, '') })}
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      <Facet
        legend={t.filters.subject}
        options={subjectOptions}
        selected={filters.subjects}
        onChange={(subjects) => set({ subjects })}
        limit={10}
      />
      <Facet
        legend={t.filters.translatedFrom}
        options={languageOptions}
        selected={filters.translatedFrom}
        onChange={(translatedFrom) => set({ translatedFrom })}
      />

      <div className="border-t border-rule pt-3 pb-4">
        <label className="flex cursor-pointer items-baseline gap-2">
          <input
            type="checkbox"
            checked={filters.hasFile}
            onChange={(e) => set({ hasFile: e.target.checked })}
            className="translate-y-px accent-ink"
          />
          {t.filters.hasFile}
        </label>
      </div>

      <button
        type="button"
        onClick={() => onChange(EMPTY_FILTERS)}
        className="text-link underline underline-offset-[0.15em] hover:text-ink"
      >
        {t.filters.clear}
      </button>
    </div>
  )
}
