import { useState, type FormEvent } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { SITE_NAME } from '../config'
import { useAuth } from '../lib/auth'
import { problemOf } from '../lib/errors'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { useDocumentTitle } from '../lib/useAsync'
import { useAdminStrings } from './strings'
import { buttonClass, Field, inputClass, Status } from './ui'

/**
 * Email and password. The browser's own "Please fill out this field" bubbles are switched off
 * (noValidate); every message here is the site's own, in the interface language.
 */
export function LoginForm({ initialEmail = '' }: { initialEmail?: string }) {
  const s = useAdminStrings()
  const { t } = useI18n()
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [invalid, setInvalid] = useState<'email' | 'password' | ''>('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const address = email.trim()
    if (!address) return fail(s.login.emailMissing, 'email')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return fail(s.login.emailInvalid, 'email')
    if (!password) return fail(s.login.passwordMissing, 'password')
    setWorking(true)
    setError('')
    setInvalid('')
    const { error } = await supabase.auth.signInWithPassword({ email: address, password })
    setWorking(false)
    if (!error) return
    const problem = problemOf(error)
    if (problem !== 'wrongLogin') console.error(error)
    setError(
      problem === 'offline' || problem === 'tooManyTries' || problem === 'server'
        ? t.problems[problem]
        : problem === 'wrongLogin'
          ? s.login.failed
          : t.problems.unknown,
    )
  }

  function fail(message: string, field: 'email' | 'password') {
    setError(message)
    setInvalid(field)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={s.login.email}>
        {(props) => (
          <input
            {...props}
            type="email"
            autoComplete="username"
            aria-invalid={invalid === 'email' || undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      <Field label={s.login.password}>
        {(props) => (
          <input
            {...props}
            type="password"
            autoComplete="current-password"
            aria-invalid={invalid === 'password' || undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      <button type="submit" disabled={working} className={buttonClass.primary}>
        {working ? s.login.working : s.login.submit}
      </button>
      <Status error={error} />
    </form>
  )
}

export function LoginPage() {
  const s = useAdminStrings()
  const { ready, session } = useAuth()
  const [params] = useSearchParams()
  useDocumentTitle(s.login.title, SITE_NAME)

  // Only paths inside the admin area, so a crafted link cannot send someone elsewhere after signing in.
  const next = params.get('next') ?? ''
  const target = next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin'
  if (ready && session) return <Navigate to={target} replace />

  return (
    <div className="max-w-sm">
      <h1 className="font-serif text-title font-semibold">{s.login.title}</h1>
      <p className="mt-2 text-ink-2">{s.login.intro}</p>
      <div className="mt-6">
        <LoginForm />
      </div>
    </div>
  )
}
