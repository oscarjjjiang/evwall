import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Alert, Button, Field, Input } from '../components/ui'
import { friendlyError } from '../lib/errors'
import { useAuth } from '../lib/session'
import { supabase } from '../lib/supabase'

/**
 * Landing page for invite links and password-reset links.
 * Supabase puts a one-time session in the URL; supabase-js picks it up
 * automatically, then the person chooses a password here.
 */
export default function SetPassword() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [waited, setWaited] = useState(false)

  // Give supabase-js a moment to read the token from the link.
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 1500)
    return () => clearTimeout(t)
  }, [])

  const linkError = new URLSearchParams(window.location.hash.slice(1)).get('error_description')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setError('Use at least 8 characters.')
    if (password !== confirm) return setError('The two passwords don’t match.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(friendlyError(error))
    else navigate('/', { replace: true })
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        {loading || (!session && !waited && !linkError) ? (
          <p className="text-center text-slate-500" role="status">Checking your link…</p>
        ) : !session ? (
          <div className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm">
            <h1 className="text-lg font-semibold">This link has expired or was already used</h1>
            <p className="mt-2 text-sm text-slate-600">
              {linkError ? `${linkError}. ` : ''}Ask a club admin for a new login link (Members page → “New login link”).
            </p>
            <a href="/login" className="mt-4 inline-block text-sm underline">
              Go to log in
            </a>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <h1 className="text-lg font-semibold">Choose your password</h1>
              <p className="mt-1 text-sm text-slate-600">
                You’re signing in as <b>{session.user.email}</b>.
              </p>
            </div>
            <Field label="New password" htmlFor="pw" hint="At least 8 characters.">
              <Input id="pw" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <Field label="Type it again" htmlFor="pw2">
              <Input id="pw2" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            {error && <Alert>{error}</Alert>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Saving…' : 'Save password and continue'}
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
