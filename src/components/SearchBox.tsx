import { useId, type FormEvent } from 'react'
import { useI18n } from '../lib/i18n'

export function SearchBox({
  value,
  onChange,
  onSubmit,
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
}) {
  const { t } = useI18n()
  const id = useId()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit(value.trim())
  }

  return (
    <form role="search" onSubmit={submit} className="max-w-measure">
      <label htmlFor={id} className="mb-1 block font-semibold">
        {t.search.label}
      </label>
      <div className="flex">
        <input
          id={id}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t.search.placeholder}
          className="min-w-0 flex-1 rounded-l-sm border border-ink-2 bg-paper px-3 py-2 font-serif text-body placeholder:text-ink-2"
        />
        <button type="submit" className="rounded-r-sm border border-l-0 border-ink bg-ink px-4 font-semibold text-paper hover:bg-ink-2">
          {t.search.button}
        </button>
      </div>
    </form>
  )
}
