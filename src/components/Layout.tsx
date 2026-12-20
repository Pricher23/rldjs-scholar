import { Link, Outlet, ScrollRestoration } from 'react-router'
import { DATABASE_NAME, SITE_NAME } from '../config'
import { useI18n } from '../lib/i18n'
import { SiteHeader } from './SiteHeader'
import { OfflineBanner } from './States'

export function Layout() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:bg-paper focus:px-3 focus:py-2"
      >
        {t.skipLink}
      </a>
      <SiteHeader />
      <OfflineBanner />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-16 focus:outline-none">
        <Outlet />
      </main>
      <footer className="border-t border-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-1 px-4 py-4 text-ink-2">
          <span>
            {SITE_NAME} · <i lang="en">{DATABASE_NAME}</i>
          </span>
          <span>{t.footer.database}</span>
          <Link to="/about" className="no-print">
            {t.nav.about}
          </Link>
          <Link to="/admin" className="no-print ml-auto">
            {t.admin.signIn}
          </Link>
        </div>
      </footer>
      <ScrollRestoration />
    </div>
  )
}
