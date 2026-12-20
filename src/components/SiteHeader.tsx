import { Link, NavLink } from 'react-router'
import { SITE_NAME } from '../config'
import { useAuth } from '../lib/auth'
import { useI18n, type Lang } from '../lib/i18n'

const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'ro', label: 'RO' },
]

const navClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'font-semibold text-ink no-underline visited:text-ink' : undefined

export function SiteHeader() {
  const { lang, setLang, t } = useI18n()
  const { isAdmin } = useAuth()

  return (
    <header className="border-b border-ink">
      <div className="mx-auto flex max-w-6xl flex-wrap items-baseline gap-x-8 gap-y-2 px-4 py-3">
        <Link to="/" className="flex items-baseline gap-2 text-heading font-semibold text-ink no-underline visited:text-ink">
          <span aria-hidden="true" className="inline-block size-3 translate-y-px bg-seal" />
          {SITE_NAME}
        </Link>
        <nav aria-label={SITE_NAME} className="no-print">
          <ul className="flex gap-5">
            <li>
              <NavLink to="/search" className={navClass}>
                {t.nav.search}
              </NavLink>
            </li>
            <li>
              <NavLink to="/about" className={navClass}>
                {t.nav.about}
              </NavLink>
            </li>
            {isAdmin && (
              <li>
                <NavLink to="/admin" className={navClass}>
                  {t.admin.nav}
                </NavLink>
              </li>
            )}
          </ul>
        </nav>
        <div role="group" aria-label={t.langSwitch} className="no-print ml-auto flex gap-1">
          {LANGS.map(({ code, label }, i) => (
            <span key={code} className="flex gap-1">
              {i > 0 && <span aria-hidden="true" className="text-ink-2">/</span>}
              <button
                type="button"
                lang={code}
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={lang === code ? 'font-semibold text-ink' : 'text-link underline underline-offset-[0.15em] hover:text-ink'}
              >
                {label}
              </button>
            </span>
          ))}
        </div>
      </div>
    </header>
  )
}
