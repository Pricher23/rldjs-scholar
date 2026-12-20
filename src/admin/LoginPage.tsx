import { useState, type FormEvent } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { SITE_NAME } from '../config'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { useDocumentTitle } from '../lib/useAsync'
import { useAdminStrings } from './strings'
import { buttonClass, Field, inputClass, Status } from './ui'

export function LoginPage() {
  const s = useAdminStrings()
  const { ready, session } = useAuth()
  const [params] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  useDocumentTitle(s.login.title, SITE_NAME)

  // Only paths inside the admin area, so a crafted link cannot send someone elsewhere after signing in.
  const next = params.get('next') ?? ''
  const target = next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin'
  if (ready && session) return <Navigate to={target} replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setWorking(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setWorking(false)
    if (error) setError(s.login.failed)
  }

  return (
    <div className="max-w-sm">
      <h1 className="font-serif text-title font-semibold">{s.login.title}</h1>
      <p className="mt-2 text-ink-2">{s.login.intro}</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label={s.login.email}>
          {(props) => (
            <input {...props} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
          )}
        </Field>
        <Field label={s.login.password}>
          {(props) => (
            <input
              {...props}
              type="password"
              autoComplete="current-password"
              required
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
    </div>
  )
}
