import { useEffect, useState, type DependencyList } from 'react'
import { loadProblemOf } from './errors'

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; problem: 'offline' | 'server' | 'unknown'; retry: () => void }
  | { status: 'ready'; data: T }

/**
 * Runs load() when the deps change and tracks its state. A result that arrives after the deps
 * have changed again is dropped, so a slow answer never replaces a newer one.
 * delayMs waits before loading, so typing a year does not send one request per digit.
 */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList, delayMs = 0): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    setState((s) => (s.status === 'loading' ? s : { status: 'loading' }))
    const timer = setTimeout(() => {
      load().then(
        (data) => current && setState({ status: 'ready', data }),
        (error: unknown) => {
          console.error(error)
          if (current) setState({ status: 'error', problem: loadProblemOf(error), retry: () => setAttempt((n) => n + 1) })
        },
      )
    }, delayMs)
    return () => {
      current = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller lists what load() depends on
  }, [...deps, attempt])

  // A load that failed while offline is tried again as soon as the connection is back.
  const failed = state.status === 'error'
  useEffect(() => {
    if (!failed) return
    const retry = () => setAttempt((n) => n + 1)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [failed])

  return state
}

/** Sets the browser tab title: "Page · RLDJS Scholar". */
export function useDocumentTitle(title: string | undefined, siteName: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${siteName}` : siteName
  }, [title, siteName])
}
