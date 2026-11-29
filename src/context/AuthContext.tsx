import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { Session, User, Provider } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import type { Profile, SavingsGroup, UserRole } from '../types/database'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  role: UserRole | null
  activeGroup: SavingsGroup | null
  loading: boolean
  refreshProfile: () => Promise<void>
  refreshActiveGroup: () => Promise<void>
  setActiveGroup: (group: SavingsGroup | null) => void
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null; role: UserRole | null }>
  signUpWithEmail: (params: {
    email: string
    password: string
    full_name: string
    username: string
    phone: string
  }) => Promise<{ error: string | null }>
  signInWithOAuth: (provider: Provider) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [activeGroup, setActiveGroup] = useState<SavingsGroup | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchUserRole = async (uid: string): Promise<UserRole> => {
    try {
      // 1. Coba RPC get_my_role (SECURITY DEFINER)
      const { data: rpcRole, error: rpcErr } = await supabase.rpc('get_my_role')
      if (!rpcErr && rpcRole && (rpcRole === 'admin' || rpcRole === 'member')) {
        return rpcRole as UserRole
      }

      // 2. Fallback direct query ke tabel user_roles
      const { data: roleData, error: roleErr } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', uid)
        .maybeSingle()

      if (!roleErr && roleData?.role && (roleData.role === 'admin' || roleData.role === 'member')) {
        return roleData.role as UserRole
      }

      return 'member'
    } catch {
      return 'member'
    }
  }

  const loadUserContext = useCallback(async (uid: string): Promise<{ role: UserRole; profile: Profile | null; activeGroup: SavingsGroup | null }> => {
    try {
      const [resolvedRole, { data: profData }, { data: groupData }] = await Promise.all([
        fetchUserRole(uid),
        supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
        supabase
          .from('savings_groups')
          .select('*')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ])

      const p = (profData as Profile | null) ?? null
      const g = (groupData as SavingsGroup | null) ?? null

      setProfile(p)
      setRole(resolvedRole)
      setActiveGroup(g)

      return { role: resolvedRole, profile: p, activeGroup: g }
    } catch (err) {
      console.error('Gagal memuat user context:', err)
      setRole('member')
      return { role: 'member', profile: null, activeGroup: null }
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (!user) return
    const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (data) setProfile(data as Profile)
  }, [user])

  const refreshActiveGroup = useCallback(async () => {
    if (!user) return
    const { data } = await supabase
      .from('savings_groups')
      .select('*')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    setActiveGroup((data as SavingsGroup | null) ?? null)
  }, [user])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    let mounted = true

    supabase.auth.getSession().then(async ({ data: { session: currentSession } }) => {
      if (!mounted) return
      setSession(currentSession)
      setUser(currentSession?.user ?? null)
      if (currentSession?.user) {
        await loadUserContext(currentSession.user.id)
      } else {
        setRole(null)
        setProfile(null)
        setActiveGroup(null)
      }
      if (mounted) setLoading(false)
    })

    const { data: authListener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (!mounted) return
      setSession(newSession)
      setUser(newSession?.user ?? null)
      if (newSession?.user) {
        await loadUserContext(newSession.user.id)
      } else {
        setProfile(null)
        setRole(null)
        setActiveGroup(null)
      }
      if (mounted) setLoading(false)
    })

    return () => {
      mounted = false
      authListener.subscription.unsubscribe()
    }
  }, [loadUserContext])

  const signInWithEmail = async (email: string, password: string) => {
    setLoading(true)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setLoading(false)
      return { error: error.message, role: null }
    }

    if (data.user) {
      const { role: userRole } = await loadUserContext(data.user.id)
      setSession(data.session)
      setUser(data.user)
      setLoading(false)
      return { error: null, role: userRole }
    }

    setLoading(false)
    return { error: null, role: null }
  }

  const signUpWithEmail = async (params: {
    email: string
    password: string
    full_name: string
    username: string
    phone: string
  }) => {
    const { error } = await supabase.auth.signUp({
      email: params.email,
      password: params.password,
      options: {
        data: {
          full_name: params.full_name,
          username: params.username,
          phone: params.phone,
        },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    })
    return { error: error ? error.message : null }
  }

  const signInWithOAuth = async (provider: Provider) => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    })
    return { error: error ? error.message : null }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setUser(null)
    setProfile(null)
    setRole(null)
    setActiveGroup(null)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        role,
        activeGroup,
        loading,
        refreshProfile,
        refreshActiveGroup,
        setActiveGroup,
        signInWithEmail,
        signUpWithEmail,
        signInWithOAuth,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
