import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router'
import ThemeSwitcher from '../components/ThemeSwitcher'
import { Alert, Button, Field, Input } from '../components/ui'
import { friendlyError } from '../lib/errors'
import { useAuth } from '../lib/session'
import { supabase } from '../lib/supabase'

export default function Login() {
  const { session } = useAuth()
  const [club, setClub] = useState<{ club_name: string; tagline: string } | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [mode, setMode] = useState<'login' | 'forgot'>('login')

  useEffect(() => {
    supabase.from('club_settings').select('club_name, tagline').single().then(({ data }) => setClub(data))
  }, [])

  if (session) return <Navigate to="/" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setError(friendlyError(error))
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/set-password`,
      })
      if (error) setError(friendlyError(error))
      else
        setNotice(
          'If that email has an account, a reset link is on its way. No email after a few minutes? Ask a club admin for a login link from the Members page.',
        )
    }
    setBusy(false)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="absolute top-3 right-3"><ThemeSwitcher /></div>
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-slate-900 text-xl text-white" aria-hidden>
            ⚡
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{club?.club_name ?? 'EVWall'}</h1>
          {club?.tagline && <p className="mt-1 text-sm text-slate-600">{club.tagline}</p>}
        </div>

        <form onSubmit={onSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold">{mode === 'login' ? 'Log in' : 'Reset your password'}</h2>
          <Field label="Email" htmlFor="email">
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {mode === 'login' && (
            <Field label="Password" htmlFor="password">
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          )}
          {error && <Alert>{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Send reset link'}
          </Button>
          <button
            type="button"
            className="w-full text-center text-sm text-slate-600 hover:underline"
            onClick={() => {
              setMode(mode === 'login' ? 'forgot' : 'login')
              setError(null)
              setNotice(null)
            }}
          >
            {mode === 'login' ? 'Forgot your password?' : 'Back to log in'}
          </button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-500">
          New here? Accounts are invite-only. Ask a club admin to invite you.
        </p>
      </div>
    </div>
  )
}
