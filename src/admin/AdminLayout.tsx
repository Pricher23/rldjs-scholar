import { useEffect, useRef } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { PageLoading } from '../components/States'
import { useAuth } from '../lib/auth'
import { LoginForm } from './LoginPage'
import { buttonClass } from './ui'
import { useAdminStrings } from './strings'

const tab = ({ isActive }: { isActive: boolean }) =>
  isActive ? 'font-semibold text-ink no-underline visited:text-ink' : undefined

/** Over the page when the sign-in expired: the page underneath keeps its unsaved changes. */
function SignInAgain({ email }: { email: string }) {
  const s = useAdminStrings()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="sign-in-again"
      onCancel={(e) => e.preventDefault()}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-sm border border-ink-2 bg-paper p-6 text-ink shadow-modal"
    >
      <h2 id="sign-in-again" className="font-serif text-heading font-semibold">
        {s.login.expiredTitle}
      </h2>
      <p className="mt-2 mb-5 text-ink-2">{s.login.expiredText}</p>
      <LoginForm initialEmail={email} />
      <p className="mt-5">
        <Link to="/">{s.login.leave}</Link>
      </p>
    </dialog>
  )
}

/** Every admin page sits inside this: it sends visitors to the sign-in page. */
export function AdminLayout() {
  const s = useAdminStrings()
  const { ready, session, isAdmin, roleCheckFailed, recheck, signedOutOnPurpose, lastEmail, signOut } = useAuth()
  const location = useLocation()
  // Set once an admin has seen the admin area in this visit: losing the session after that is an expiry.
  const wasAdmin = useRef(false)
  if (session && isAdmin) wasAdmin.current = true
  const expired = !session && wasAdmin.current && !signedOutOnPurpose
  if (signedOutOnPurpose) wasAdmin.current = false

  if (!ready && !wasAdmin.current) return <PageLoading />
  if (!session && !expired) return <Navigate to={`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (session && roleCheckFailed && !wasAdmin.current)
    return (
      <div role="alert" className="max-w-measure">
        <p className="font-serif text-body">{s.login.roleCheckFailed}</p>
        <button type="button" onClick={recheck} className={`mt-4 ${buttonClass.secondary}`}>
          {s.common.retry}
        </button>
      </div>
    )
  if (session && !isAdmin && !roleCheckFailed && !wasAdmin.current)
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
            <span className="max-sm:hidden">{s.nav.signedInAs(session?.user.email ?? lastEmail)}</span>
            <button type="button" onClick={signOut} className={buttonClass.link}>
              {s.nav.signOut}
            </button>
          </li>
        </ul>
      </nav>
      <Outlet />
      {expired && <SignInAgain email={lastEmail} />}
    </div>
  )
}
