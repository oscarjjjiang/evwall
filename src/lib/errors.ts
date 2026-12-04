/** Turn Supabase/Postgres/network errors into a sentence a club member understands. */
export function friendlyError(err: unknown): string {
  const e = (err ?? {}) as { message?: string; code?: string }
  const msg = e.message ?? String(err)

  if (/Failed to fetch|NetworkError|Load failed/i.test(msg))
    return "Can't reach the server. Check your internet connection and try again."
  if (/row-level security|violates row-level/i.test(msg) || e.code === '42501') {
    // Our own trigger messages are already friendly: keep them.
    if (e.code === '42501' && !/row-level security|permission denied/i.test(msg)) return msg
    return "You don't have permission to do that. Ask a lead or admin if you think you should."
  }
  if (/JWT expired|invalid JWT|refresh token/i.test(msg)) return 'Your session expired. Please log in again.'
  if (/Invalid login credentials/i.test(msg)) return 'Wrong email or password.'
  if (/violates foreign key constraint/i.test(msg))
    return 'This is still used somewhere else (for example by tasks), so it can’t be removed yet.'
  if (/duplicate key/i.test(msg)) return 'That already exists.'
  return msg
}
