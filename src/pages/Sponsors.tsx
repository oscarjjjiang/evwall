import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import SponsorForm from '../components/SponsorForm'
import { Alert, Badge, Button, Card, EmptyState, Loading, PageHeader } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { useDirectory } from '../lib/session'
import { STATUS_TONE, statusLabel, supportText } from '../lib/sponsors'
import { run, supabase } from '../lib/supabase'

export default function Sponsors() {
  const { isAdmin } = useDirectory()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const { data, error, loading } = useAsync(async () => {
    const [sponsors, tasks] = await Promise.all([
      run(supabase.from('sponsors').select('*').order('name')),
      run(supabase.from('tasks').select('id, sponsor_id, stage').not('sponsor_id', 'is', null)),
    ])
    return { sponsors, tasks }
  }, [])

  return (
    <>
      <PageHeader
        title="Sponsors"
        subtitle="Who supports the club, and the work their support made possible."
        actions={isAdmin && !adding && <Button onClick={() => setAdding(true)}>+ Add sponsor</Button>}
      />
      {adding && (
        <Card className="mb-6 p-5">
          <SponsorForm onSaved={(id) => navigate(`/sponsors/${id}`)} onCancel={() => setAdding(false)} />
        </Card>
      )}
      {error && <Alert>{error}</Alert>}
      {loading && !data && <Loading />}
      {data && data.sponsors.length === 0 && (
        <EmptyState title="No sponsors yet">
          {isAdmin
            ? 'Add your first sponsor, then link tasks to it so you can show them exactly what their support delivered.'
            : 'When an admin adds sponsors, they’ll show up here with the work each one made possible.'}
        </EmptyState>
      )}
      {data && data.sponsors.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.sponsors.map((s) => {
            const tasks = data.tasks.filter((t) => t.sponsor_id === s.id)
            const done = tasks.filter((t) => t.stage === 'done').length
            const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
            return (
              <Link key={s.id} to={`/sponsors/${s.id}`} className="group">
                <Card className="h-full p-4 transition-shadow group-hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold text-slate-900 group-hover:underline">{s.name}</h2>
                    <Badge tone={STATUS_TONE[s.status]}>{statusLabel(s.status)}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{supportText(s)}</p>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>{tasks.length ? `${done} of ${tasks.length} tasks delivered` : 'No linked tasks yet'}</span>
                      {tasks.length > 0 && <span>{pct}%</span>}
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.name} delivery progress`}>
                      <div className="h-full rounded-full bg-green-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}
