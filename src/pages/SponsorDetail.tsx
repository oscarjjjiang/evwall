import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import SponsorForm from '../components/SponsorForm'
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, Input, Loading, Section, StageBadge, TrackChip } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { dueLabel } from '../lib/dates'
import { friendlyError } from '../lib/errors'
import { useDirectory } from '../lib/session'
import { sponsorSummary, STATUS_TONE, statusLabel, supportText } from '../lib/sponsors'
import { run, supabase } from '../lib/supabase'
import { compareTasks } from '../lib/tasks'
import { STAGES, type Sponsor } from '../lib/types'

export default function SponsorDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { isAdmin, me, club, trackById, profileById } = useDirectory()
  const canSeeContacts = isAdmin || me.role === 'lead'

  const { data, error, loading, reload } = useAsync(async () => {
    const sponsorRes = await supabase.from('sponsors').select('*').eq('id', id).maybeSingle()
    if (sponsorRes.error) throw sponsorRes.error
    const sponsor: Sponsor | null = sponsorRes.data
    const [tasks, contacts] = await Promise.all([
      run(supabase.from('tasks').select('*').eq('sponsor_id', id)),
      // RLS returns contacts only to leads and admins; members simply get none.
      run(supabase.from('sponsor_contacts').select('*').eq('sponsor_id', id).order('contact_name')),
    ])
    const proofs = tasks.length
      ? await run(supabase.from('task_proof').select('task_id').in('task_id', tasks.map((t) => t.id)))
      : []
    return { sponsor, tasks: tasks.sort(compareTasks), contacts, proofs }
  }, [id])

  const [editing, setEditing] = useState(false)
  const [copied, setCopied] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [contact, setContact] = useState({ contact_name: '', email: '', phone: '' })
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (loading && !data) return <Loading />
  if (error) return <Alert>{error}</Alert>
  if (!data?.sponsor)
    return <EmptyState title="Sponsor not found" action={<ButtonLink to="/sponsors">All sponsors</ButtonLink>} />

  const { sponsor, tasks, contacts, proofs } = data
  const proofCount = (taskId: string) => proofs.filter((p) => p.task_id === taskId).length
  const done = tasks.filter((t) => t.stage === 'done').length

  async function copySummary() {
    const text = sponsorSummary(sponsor!, tasks, club.club_name, (tid) => trackById(tid)?.name ?? '')
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  async function addContact(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('sponsor_contacts').insert({
      sponsor_id: sponsor!.id,
      contact_name: contact.contact_name.trim(),
      email: contact.email.trim() || null,
      phone: contact.phone.trim() || null,
    })
    if (error) return setMsg(friendlyError(error))
    setContact({ contact_name: '', email: '', phone: '' })
    reload()
  }

  async function removeContact(cid: string) {
    const { error } = await supabase.from('sponsor_contacts').delete().eq('id', cid)
    if (error) setMsg(friendlyError(error))
    else reload()
  }

  async function deleteSponsor() {
    const { error } = await supabase.from('sponsors').delete().eq('id', sponsor!.id)
    if (error) setMsg(friendlyError(error))
    else navigate('/sponsors', { replace: true })
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/sponsors" className="text-sm text-slate-500 hover:underline">← Sponsors</Link>

      {editing ? (
        <Card className="mt-3 mb-6 p-5">
          <SponsorForm sponsor={sponsor} onSaved={() => { setEditing(false); reload() }} onCancel={() => setEditing(false)} />
        </Card>
      ) : (
        <div className="mt-3 mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{sponsor.name}</h1>
              <Badge tone={STATUS_TONE[sponsor.status]}>{statusLabel(sponsor.status)}</Badge>
            </div>
            <p className="mt-1 text-slate-700">{supportText(sponsor)}</p>
            {sponsor.notes && <p className="mt-2 max-w-prose text-sm whitespace-pre-wrap text-slate-600">{sponsor.notes}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={copySummary}>{copied ? 'Copied ✓' : '📋 Copy progress update'}</Button>
            {isAdmin && <Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>}
            {isAdmin && (confirmDelete ? (
              <>
                <Button variant="danger" onClick={deleteSponsor}>Delete for good</Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Keep</Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmDelete(true)}>Delete</Button>
            ))}
          </div>
        </div>
      )}

      {msg && <div className="mb-4"><Alert>{msg}</Alert></div>}

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div className="min-w-0">
          <Section title={`What their support delivered (${done} of ${tasks.length} done)`}>
            {tasks.length === 0 ? (
              <EmptyState title="No tasks linked yet">
                Leads can link a task to this sponsor from the task’s Edit page (Sponsor field). Then this page becomes a live report of what the support paid for.
              </EmptyState>
            ) : (
              <div className="space-y-5">
                {[...STAGES].reverse().map((s) => {
                  const list = tasks.filter((t) => t.stage === s.id)
                  if (!list.length) return null
                  return (
                    <div key={s.id}>
                      <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{s.label} ({list.length})</h3>
                      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                        {list.map((t) => {
                          const due = dueLabel(t.due_date, t.stage === 'done')
                          const n = proofCount(t.id)
                          return (
                            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
                              <TrackChip track={trackById(t.track_id)} size="sm" />
                              <Link to={`/tasks/${t.id}`} className="min-w-0 flex-1 font-medium text-slate-900 hover:underline">{t.title}</Link>
                              <StageBadge stage={t.stage} />
                              {n > 0 && <Link to={`/tasks/${t.id}#proof`} className="text-xs text-slate-600 underline">📎 {n} proof</Link>}
                              <span className="w-full text-xs text-slate-500 sm:w-auto">
                                {profileById(t.owner_id)?.full_name} · {due.text}
                              </span>
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )
                })}
              </div>
            )}
          </Section>
        </div>

        <aside>
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-slate-900">Contacts</h2>
            {!canSeeContacts ? (
              <p className="mt-2 text-sm text-slate-600">Contact details are visible to leads and admins.</p>
            ) : (
              <>
                {contacts.length === 0 && <p className="mt-2 text-sm text-slate-500">No contacts yet.</p>}
                <ul className="mt-2 space-y-3">
                  {contacts.map((c) => (
                    <li key={c.id} className="text-sm">
                      <p className="font-medium text-slate-900">{c.contact_name}</p>
                      {c.email && <a href={`mailto:${c.email}`} className="block text-slate-600 underline">{c.email}</a>}
                      {c.phone && <a href={`tel:${c.phone}`} className="block text-slate-600">{c.phone}</a>}
                      {isAdmin && <button onClick={() => removeContact(c.id)} className="text-xs text-red-700 hover:underline">Remove</button>}
                    </li>
                  ))}
                </ul>
                {isAdmin && (
                  <form onSubmit={addContact} className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                    <Input required placeholder="Name" value={contact.contact_name} onChange={(e) => setContact({ ...contact, contact_name: e.target.value })} aria-label="Contact name" />
                    <Input type="email" placeholder="Email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} aria-label="Contact email" />
                    <Input placeholder="Phone" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} aria-label="Contact phone" />
                    <Button type="submit" size="sm" variant="secondary">Add contact</Button>
                  </form>
                )}
              </>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}
