import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Status =
  | { state: 'checking' }
  | { state: 'ok'; visibleTracks: number }
  | { state: 'error'; message: string }

// Phase 1 placeholder: proves the app can reach Supabase.
// Replaced by the login + My Tasks screens in Phase 2.
export default function SetupCheck() {
  const [status, setStatus] = useState<Status>({ state: 'checking' })

  useEffect(() => {
    supabase
      .from('tracks')
      .select('id')
      .then(({ data, error }) => {
        // 42501 = "permission denied": logged-out visitors have no table
        // access at all, which proves we reached the database and it is locked.
        if (error?.code === '42501') setStatus({ state: 'ok', visibleTracks: 0 })
        else if (error) setStatus({ state: 'error', message: error.message })
        else setStatus({ state: 'ok', visibleTracks: data.length })
      })
  }, [])

  return (
    <main className="mx-auto max-w-xl p-6 font-sans">
      <h1 className="text-3xl font-bold">EVWall</h1>
      <p className="mt-1 text-slate-600">Electrathon Club team board: Phase 1 setup check</p>

      <div className="mt-6 rounded-lg border p-4">
        {status.state === 'checking' && <p>Contacting Supabase…</p>}
        {status.state === 'ok' && (
          <>
            <p className="font-semibold text-green-700">✓ Connected to Supabase</p>
            <p className="mt-2 text-sm text-slate-600">
              Tracks visible while logged out: <b>{status.visibleTracks}</b>.{' '}
              {status.visibleTracks === 0
                ? 'That is correct: logged-out visitors can see nothing until they log in.'
                : 'Expected 0. Check that RLS is enabled on the tracks table.'}
            </p>
          </>
        )}
        {status.state === 'error' && (
          <p className="text-red-700">✗ Could not reach the database: {status.message}</p>
        )}
      </div>
    </main>
  )
}
