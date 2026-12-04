import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { run, supabase } from './supabase'
import type { ClubSettings, Profile, Task, Track, TrackMember } from './types'

// ---------------------------------------------------------------------------
// Auth: who is logged in
// ---------------------------------------------------------------------------
type AuthValue = { session: Session | null; loading: boolean }
const AuthContext = createContext<AuthValue>({ session: null, loading: true })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={{ session, loading }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

// ---------------------------------------------------------------------------
// Directory: small, club-wide data every page needs (tracks, people, settings).
// Loaded once after login and shared, so pages can look up names and colours
// without joining in every query.
// ---------------------------------------------------------------------------
export type Directory = {
  club: ClubSettings
  tracks: Track[]
  profiles: Profile[]
  members: TrackMember[]
  me: Profile
  myTrackIds: Set<string>
  isAdmin: boolean
  trackById: (id: string | null | undefined) => Track | undefined
  profileById: (id: string | null | undefined) => Profile | undefined
  /** Active people who are a lead of the given track. */
  leadsOf: (trackId: string) => Profile[]
  /** Track ids a person belongs to. */
  tracksOf: (profileId: string) => Track[]
  /** Admin, or lead of the task's track: may edit everything on a task. */
  canManageTrack: (trackId: string) => boolean
  /** canManage, or owner/backup: may move stage, unblock, add proof. */
  canEditTask: (task: Pick<Task, 'track_id' | 'owner_id' | 'backup_id'>) => boolean
  reload: () => Promise<void>
}

const DirectoryContext = createContext<Directory | null>(null)

export function DirectoryProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [raw, setRaw] = useState<{
    club: ClubSettings
    tracks: Track[]
    profiles: Profile[]
    members: TrackMember[]
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [club, tracks, profiles, members] = await Promise.all([
        run(supabase.from('club_settings').select('*').single()),
        run(supabase.from('tracks').select('*').order('position')),
        run(supabase.from('profiles').select('*').order('full_name')),
        run(supabase.from('track_members').select('*')),
      ])
      setRaw({ club, tracks, profiles, members })
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load, userId])

  const value = useMemo<Directory | null>(() => {
    if (!raw) return null
    const me = raw.profiles.find((p) => p.id === userId)
    if (!me) return null
    const trackMap = new Map(raw.tracks.map((t) => [t.id, t]))
    const profileMap = new Map(raw.profiles.map((p) => [p.id, p]))
    const myTrackIds = new Set(raw.members.filter((m) => m.profile_id === userId).map((m) => m.track_id))
    const isAdmin = me.role === 'admin'
    const canManageTrack = (trackId: string) => isAdmin || (me.role === 'lead' && myTrackIds.has(trackId))
    return {
      ...raw,
      me,
      myTrackIds,
      isAdmin,
      trackById: (id) => (id ? trackMap.get(id) : undefined),
      profileById: (id) => (id ? profileMap.get(id) : undefined),
      leadsOf: (trackId) =>
        raw.members
          .filter((m) => m.track_id === trackId)
          .map((m) => profileMap.get(m.profile_id))
          .filter((p): p is Profile => !!p && p.role === 'lead' && p.is_active),
      tracksOf: (profileId) =>
        raw.members
          .filter((m) => m.profile_id === profileId)
          .map((m) => trackMap.get(m.track_id))
          .filter((t): t is Track => !!t),
      canManageTrack,
      canEditTask: (task) =>
        canManageTrack(task.track_id) || task.owner_id === userId || task.backup_id === userId,
      reload: load,
    }
  }, [raw, userId, load])

  if (error)
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="font-semibold text-red-700">Couldn’t load club data</p>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <button className="mt-4 text-sm underline" onClick={() => supabase.auth.signOut()}>
          Log out
        </button>
      </div>
    )
  if (!value)
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500" role="status">
        Loading…
      </div>
    )

  return <DirectoryContext.Provider value={value}>{children}</DirectoryContext.Provider>
}

export function useDirectory(): Directory {
  const d = useContext(DirectoryContext)
  if (!d) throw new Error('useDirectory must be used inside DirectoryProvider')
  return d
}
