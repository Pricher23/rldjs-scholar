import { Component, type ReactNode } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { SITE_NAME } from '../config'
import { isOutdatedCode } from '../lib/errors'
import { useI18n } from '../lib/i18n'
import { useDocumentTitle } from '../lib/useAsync'
import { NotFound } from '../pages/NotFoundPage'

const RELOAD_KEY = 'rldjs-reloaded-for-update'

/**
 * After a new version is published, a page left open still asks for the old version's files,
 * which are gone. Reloading once fixes it; the time is remembered so a real fault cannot loop.
 */
function reloadOnceForUpdate(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < 30_000) return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    return false
  }
  window.location.reload()
  return true
}

function CrashMessage({ updated }: { updated: boolean }) {
  const { t } = useI18n()
  const title = updated ? t.crash.updatedTitle : t.crash.title
  useDocumentTitle(title, SITE_NAME)
  return (
    <div role="alert" className="max-w-measure">
      <h1 className="font-serif text-title font-semibold">{title}</h1>
      <p className="mt-3 font-serif text-body">{updated ? t.crash.updatedText : t.crash.text}</p>
      <div className="mt-5 flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-sm border border-ink bg-ink px-3 py-1.5 font-semibold text-paper hover:bg-ink-2"
        >
          {t.crash.reload}
        </button>
        <Link to="/" reloadDocument>
          {t.crash.home}
        </Link>
      </div>
    </div>
  )
}

/** Shown in place of a page that failed: inside the normal header and footer when they still work. */
export function RouteError() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />
  const updated = isOutdatedCode(error)
  if (updated && reloadOnceForUpdate()) return null
  console.error(error)
  return <CrashMessage updated={updated} />
}

/** Shown when the header and footer themselves failed. */
export function RootRouteError() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <p className="mb-8 font-semibold">{SITE_NAME}</p>
      <RouteError />
    </main>
  )
}

/**
 * The last safety net, outside everything else (even the language setting): a plain page in both
 * languages, written without any of the site's own parts in case those are what failed.
 */
export class AppCrashBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main role="alert" className="mx-auto max-w-measure px-4 py-10 font-serif text-body">
        <p className="mb-8 font-sans font-semibold">{SITE_NAME}</p>
        <h1 className="text-title font-semibold">Something went wrong</h1>
        <p className="mt-3">Reloading the page usually fixes it. If it keeps happening, please tell the site’s administrator.</p>
        <h2 className="mt-8 text-title font-semibold" lang="ro">
          Ceva nu a funcționat
        </h2>
        <p className="mt-3" lang="ro">
          De obicei, reîncărcarea paginii rezolvă problema. Dacă se repetă, spuneți-i administratorului site-ului.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 rounded-sm border border-ink bg-ink px-3 py-1.5 font-sans font-semibold text-paper"
        >
          Reload · Reîncărcați
        </button>
      </main>
    )
  }
}
