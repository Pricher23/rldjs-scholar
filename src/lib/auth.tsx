import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase'

interface Auth {
  /** False until the stored session has been read, so pages do not flash "signed out". */
  ready: boolean
  session: Session | null
  /** Being signed in is not enough: the account must also have the admin role (see README). */
  isAdmin: boolean
  /** The admin role could not be checked (no connection); `recheck` tries again. */
  roleCheckFailed: boolean
  recheck: () => void
  /** True after the Sign out button; false when a session simply expired. */
  signedOutOnPurpose: boolean
  /** The address of the last account signed in during this visit, to fill in when signing in again. */
  lastEmail: string
  signOut: () => Promise<void>
}

type State = Pick<Auth, 'ready' | 'session' | 'isAdmin' | 'roleCheckFailed'>

const AuthContext = createContext<Auth | null>(null)

async function checkAdminRole(session: Session | null): Promise<{ isAdmin: boolean; failed: boolean }> {
  if (!session) return { isAdmin: false, failed: false }
  const { data, error } = await supabase.from('user_roles').select('role').eq('user_id', session.user.id).eq('role', 'admin')
  if (error) {
    console.error(error)
    return { isAdmin: false, failed: true }
  }
  return { isAdmin: Boolean(data?.length), failed: false }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ ready: false, session: null, isAdmin: false, roleCheckFailed: false })
  const [signedOutOnPurpose, setSignedOutOnPurpose] = useState(false)
  const lastEmail = useRef('')
  const latest = useRef<Session | null>(null)

  const update = useCallback(async (session: Session | null) => {
    latest.current = session
    if (session?.user.email) lastEmail.current = session.user.email
    const role = await checkAdminRole(session)
    // A newer session may have arrived while this one was being checked.
    if (latest.current !== session) return
    setState({ ready: true, session, isAdmin: role.isAdmin, roleCheckFailed: role.failed })
    if (session) setSignedOutOnPurpose(false)
  }, [])

  useEffect(() => {
    let current = true
    supabase.auth.getSession().then(({ data }) => {
      if (current) void update(data.session)
    })
    // Calling Supabase inside this callback can deadlock its auth lock, so the role check waits a tick.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // A refreshed token is the same person: no need to ask the database again.
      if (event === 'TOKEN_REFRESHED' && session) {
        latest.current = session
        setState((s) => ({ ...s, session }))
        return
      }
      setTimeout(() => current && update(session), 0)
    })
    return () => {
      current = false
      data.subscription.unsubscribe()
    }
  }, [update])

  const signOut = async () => {
    setSignedOutOnPurpose(true)
    const { error } = await supabase.auth.signOut()
    // Without a connection the server cannot be told, but this browser forgets the session anyway.
    if (error) await supabase.auth.signOut({ scope: 'local' })
  }

  const recheck = () => {
    setState((s) => ({ ...s, ready: false }))
    void update(latest.current)
  }

  return (
    <AuthContext.Provider value={{ ...state, recheck, signedOutOnPurpose, lastEmail: lastEmail.current, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): Auth {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
