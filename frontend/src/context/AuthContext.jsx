import {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react'

import { supabase, requestAuthEmail } from '../services/supabase'
import { api } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileError, setProfileError] = useState(null)

  useEffect(() => {
    let active = true

    if (!supabase) { setLoading(false); return }
    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session)
        setLoading(false)
      }
    })

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        if (active) {
          setSession(currentSession)
          setLoading(false)
        }
      }
    )

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user?.id

  useEffect(() => {
    let active = true

    setProfile(null)
    setProfileError(null)

    if (!userId) return

    api.get('/api/auth/me')
      .then(data => {
        if (active) setProfile(data.user)
      })
      .catch(error => {
        if (active) setProfileError(error.message)
      })

    return () => {
      active = false
    }
  }, [userId])

  async function refreshProfile() {
    const data = await api.get('/api/auth/me')
    setProfile(data.user)
    setProfileError(null)
    return data.user
  }

  async function signIn(email, password) {
    if (!supabase) throw new Error('Configure Supabase to sign in.')
    const { data, error } =
      await supabase.auth.signInWithPassword({
        email,
        password
      })

    if (error) throw error

    return data
  }

  async function signUp(email, password) {
    if (!supabase) throw new Error('Configure Supabase to create accounts.')
    return requestAuthEmail(() => supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin + '/'
        }
      }))
  }

  async function verifyProducerEmail(email) {
    if (!supabase) throw new Error('Configure Supabase to create accounts.')
    return requestAuthEmail(() => supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: window.location.origin + '/',
        // A navigation hint only. Roles and approval come from the API.
        data: { producer_setup: true }
      }
    }))
  }

  async function setProducerPassword(password) {
    const { error } = await supabase.auth.updateUser({
      password, data: { producer_setup: null }
    })
    if (error) throw error
  }

  async function signOut(localOnly = false) {
    const { error } = await supabase.auth.signOut(localOnly === true ? {scope:'local'} : undefined)

    if (error) throw error

    setProfile(null)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        role: profile?.role ?? null,
        loading,
        profileError,
        signIn,
        signUp,
        verifyProducerEmail,
        setProducerPassword,
        signOut,
        refreshProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error(
      'useAuth must be used inside AuthProvider'
    )
  }

  return context
}
