import { Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { PageLoading } from '../components/States'
import { useAuth } from '../lib/auth'
import { buttonClass } from './ui'
import { useAdminStrings } from './strings'

const tab = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'font-semibold text-ink no-underline visited:text-ink' : undefined

/** Every admin page sits inside this: it sends visitors to the sign-in page. */
export function AdminLayout() {
  const s = useAdminStrings()
  const { ready, session, isAdmin, signOut } = useAuth()
  const location = useLocation()

  if (!ready) return <PageLoading />
  if (!session) return <Navigate to={`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (!isAdmin)
    return (
      <div className="max-w-measure">
        <p role="alert" className="font-serif text-body">
          {s.login.notAdmin}
        </p>
        <button type="button" onClick={signOut} className={`mt-4 ${buttonClass.secondary}`}>
          {s.nav.signOut}
        </button>
      </div>
    )

  return (
    <div>
      <nav aria-label={s.nav.title} className="no-print mb-8 border-b border-rule pb-3">
        <ul className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <li className="text-ink-2">{s.nav.title}:</li>
          <li>
            <NavLink to="/admin" end className={tab}>
              {s.nav.home}
            </NavLink>
          </li>
          <li>
            <NavLink to="/admin/questions" className={tab}>
              {s.nav.questions}
            </NavLink>
          </li>
          <li>
            <NavLink to="/admin/work/new" className={tab}>
              {s.nav.newWork}
            </NavLink>
          </li>
          <li>
            <NavLink to="/admin/subjects" className={tab}>
              {s.nav.subjects}
            </NavLink>
          </li>
          <li>
            <NavLink to="/admin/settings" className={tab}>
              {s.nav.settings}
            </NavLink>
          </li>
          <li className="ml-auto flex flex-wrap items-baseline gap-x-3 text-ink-2">
            <span className="max-sm:hidden">{s.nav.signedInAs(session.user.email ?? '')}</span>
            <button type="button" onClick={signOut} className={buttonClass.link}>
              {s.nav.signOut}
            </button>
          </li>
        </ul>
      </nav>
      <Outlet />
    </div>
  )
}
