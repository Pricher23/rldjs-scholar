import { useEffect, useState } from 'react'
import { useI18n } from '../lib/i18n'

/** Placeholder rows the height of real entries, so nothing jumps when the results arrive. */
export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <ul aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="border-b border-rule py-3">
          <div className="h-[1.55em] w-11/12 bg-rule/60 font-serif text-body" />
          <div className="mt-1 h-[1.55em] w-2/3 bg-rule/60 font-serif text-body" />
          <div className="mt-1 ml-6 h-[1.45em] w-40 bg-rule/40" />
        </li>
      ))}
    </ul>
  )
}

export function PageLoading() {
  const { t } = useI18n()
  return (
    <div className="py-6">
      <p className="sr-only" role="status">
        {t.states.loading}
      </p>
      <div aria-hidden="true" className="h-[1.3em] w-1/3 bg-rule/60 text-title" />
      <LoadingRows rows={3} />
    </div>
  )
}

/**
 * A part of the page that could not load, with a retry button. The message says whether the
 * visitor is offline or the database is down; `message` replaces the general wording.
 */
export function ErrorState({
  problem = 'unknown',
  message,
  onRetry,
}: {
  problem?: 'offline' | 'server' | 'unknown'
  message?: string
  onRetry: () => void
}) {
  const { t } = useI18n()
  const text = problem === 'offline' ? t.states.offline : problem === 'server' ? t.states.server : (message ?? t.states.error)
  return (
    <div role="alert" className="max-w-measure py-6">
      <p className="font-serif text-body">{text}</p>
      <button type="button" onClick={onRetry} className="mt-3 rounded-sm border border-ink-2 px-3 py-1 font-semibold hover:bg-rule">
        {t.states.retry}
      </button>
    </div>
  )
}

/** A thin notice under the header while the browser has no connection. */
export function OfflineBanner() {
  const { t } = useI18n()
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  if (!offline) return null
  return (
    <p role="status" className="border-b border-seal bg-paper px-4 py-2 text-center font-semibold text-seal">
      {t.states.offlineBanner}
    </p>
  )
}
