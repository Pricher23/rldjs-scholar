import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from './supabase'

interface Auth {
  /** False until the stored session has been read, so pages do not flash "signed out". */
  ready: boolean
  session: Session | null
  /** Being signed in is not enough: the account must also have the admin role (see README). */
  isAdmin: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

async function hasAdminRole(session: Session | null): Promise<boolean> {
  if (!session) return false
  const { data } = await supabase.from('user_roles').select('role').eq('user_id', session.user.id).eq('role', 'admin')
  return Boolean(data?.length)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<Auth, 'signOut'>>({ ready: false, session: null, isAdmin: false })

  useEffect(() => {
    let current = true
    const update = async (session: Session | null) => {
      const isAdmin = await hasAdminRole(session)
      if (current) setState({ ready: true, session, isAdmin })
    }
    supabase.auth.getSession().then(({ data }) => update(data.session))
    // Calling Supabase inside this callback can deadlock its auth lock, so the role check waits a tick.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => update(session), 0)
    })
    return () => {
      current = false
      data.subscription.unsubscribe()
    }
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return <AuthContext.Provider value={{ ...state, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth(): Auth {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
