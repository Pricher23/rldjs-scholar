// Form pieces shared by the admin pages.
import { useId, useState, type ReactNode } from 'react'
import { fold } from '../lib/format'
import { useAdminStrings } from './strings'

/** An input without a width, for boxes that set their own. */
export const inputBase = 'rounded-sm border border-ink-2 bg-paper px-2 py-1.5 font-serif text-body aria-[invalid=true]:border-seal'
export const inputClass = `w-full ${inputBase}`

export const buttonClass = {
  primary: 'rounded-sm bg-ink px-4 py-1.5 font-semibold text-paper hover:bg-ink-2 disabled:opacity-60',
  secondary: 'rounded-sm border border-ink-2 px-3 py-1 font-semibold hover:bg-rule disabled:opacity-60',
  link: 'text-link underline underline-offset-[0.15em] hover:text-ink',
  danger: 'rounded-sm border border-seal px-3 py-1 font-semibold text-seal hover:bg-seal hover:text-paper',
}

/** A labelled field. The input gets the id, hint and error through render props. */
export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string
  hint?: string
  error?: string
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode
  className?: string
}) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-0.5 block font-semibold">
        {label}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {hint && (
        <p id={`${id}-hint`} className="mt-0.5 text-small text-ink-2">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-0.5 text-small font-semibold text-seal">
          {error}
        </p>
      )}
    </div>
  )
}

export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="border-t border-ink pt-3 pb-6">
      <h2 className="text-heading font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 max-w-measure text-ink-2">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export interface PickItem {
  id: string
  label: string
  detail?: string
}

/**
 * Type to find an existing item (person, subject, original…), diacritics optional.
 * With onCreate, what was typed can also be added as a new item.
 */
export function Picker({
  label,
  items,
  exclude = [],
  onPick,
  onCreate,
}: {
  label: string
  items: PickItem[]
  exclude?: string[]
  onPick: (id: string) => void
  onCreate?: (text: string) => void
}) {
  const s = useAdminStrings()
  const id = useId()
  const [text, setText] = useState('')
  const query = fold(text)
  const matches = query
    ? items.filter((i) => !exclude.includes(i.id) && fold(`${i.label} ${i.detail ?? ''}`).includes(query)).slice(0, 8)
    : []
  const exact = items.some((i) => fold(i.label) === query)

  return (
    <div className="max-w-md">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={`${label}: ${s.common.search}`}
        autoComplete="off"
        className={inputClass}
      />
      {query && (
        <ul className="border border-t-0 border-ink-2 bg-paper" aria-live="polite">
          {matches.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(item.id)
                  setText('')
                }}
                className="w-full px-2 py-1 text-left hover:bg-rule focus:bg-rule"
              >
                <span className="font-serif">{item.label}</span>
                {item.detail && <span className="text-ink-2"> · {item.detail}</span>}
              </button>
            </li>
          ))}
          {matches.length === 0 && !onCreate && <li className="px-2 py-1 text-ink-2">{s.common.noMatches}</li>}
          {onCreate && !exact && (
            <li>
              <button
                type="button"
                onClick={() => {
                  onCreate(text.trim())
                  setText('')
                }}
                className="w-full px-2 py-1 text-left font-semibold text-link hover:bg-rule focus:bg-rule"
              >
                {s.common.create(text.trim())}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

/** Names or titles in other languages: a list of text + language rows. */
export function OtherNamesEditor({
  value,
  onChange,
  addLabel,
}: {
  value: { name: string; lang: 'en' | 'ja' | 'ro' }[]
  onChange: (next: { name: string; lang: 'en' | 'ja' | 'ro' }[]) => void
  addLabel: string
}) {
  const s = useAdminStrings()
  const set = (i: number, patch: Partial<{ name: string; lang: 'en' | 'ja' | 'ro' }>) =>
    onChange(value.map((n, j) => (j === i ? { ...n, ...patch } : n)))
  return (
    <div className="space-y-2">
      {value.map((n, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <select
            aria-label={s.common.lang.en + ' / ' + s.common.lang.ja + ' / ' + s.common.lang.ro}
            value={n.lang}
            onChange={(e) => set(i, { lang: e.target.value as 'en' | 'ja' | 'ro' })}
            className="rounded-sm border border-ink-2 bg-paper px-1 py-1.5"
          >
            {(['en', 'ja', 'ro'] as const).map((l) => (
              <option key={l} value={l}>
                {s.common.lang[l]}
              </option>
            ))}
          </select>
          <input
            aria-label={addLabel}
            value={n.name}
            lang={n.lang}
            onChange={(e) => set(i, { name: e.target.value })}
            className={`${inputClass} min-w-0 flex-1`}
          />
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className={buttonClass.link}>
            {s.common.remove}
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, { name: '', lang: 'en' }])} className={buttonClass.secondary}>
        {addLabel}
      </button>
    </div>
  )
}

/** "Saved." or an error, announced to screen readers. */
export function Status({ message, error }: { message?: string; error?: string }) {
  if (error)
    return (
      <p role="alert" className="font-semibold text-seal">
        {error}
      </p>
    )
  return (
    <p role="status" className="text-ink-2">
      {message ?? ''}
    </p>
  )
}

/** Supabase errors carry the database's own message ("Only admins can do this."). */
export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) return String((error as { message: unknown }).message)
  return String(error)
}
