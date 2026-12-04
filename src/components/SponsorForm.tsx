import { useState, type FormEvent } from 'react'
import { friendlyError } from '../lib/errors'
import { supabase } from '../lib/supabase'
import { SPONSOR_STATUSES, SPONSOR_SUPPORT, type Sponsor, type SponsorStatus, type SponsorSupport } from '../lib/types'
import { Alert, Button, Field, Input, Select, Textarea } from './ui'

/** Create or edit a sponsor (admins). Calls onSaved with the sponsor id. */
export default function SponsorForm({ sponsor, onSaved, onCancel }: {
  sponsor?: Sponsor
  onSaved: (id: string) => void
  onCancel: () => void
}) {
  const [form, setForm] = useState({
    name: sponsor?.name ?? '',
    support_type: (sponsor?.support_type ?? 'cash') as SponsorSupport,
    amount: sponsor?.amount != null ? String(sponsor.amount) : '',
    in_kind_description: sponsor?.in_kind_description ?? '',
    status: (sponsor?.status ?? 'prospect') as SponsorStatus,
    notes: sponsor?.notes ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const up = (k: keyof typeof form, v: string) => setForm({ ...form, [k]: v })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const amount = form.amount.trim() ? Number(form.amount) : null
    if (amount != null && (Number.isNaN(amount) || amount < 0)) return setError('Amount must be a positive number.')
    setBusy(true)
    setError(null)
    const row = {
      name: form.name.trim(),
      support_type: form.support_type,
      amount: form.support_type === 'in_kind' ? null : amount,
      in_kind_description: form.support_type === 'cash' ? null : form.in_kind_description.trim() || null,
      status: form.status,
      notes: form.notes.trim(),
    }
    const res = sponsor
      ? await supabase.from('sponsors').update(row).eq('id', sponsor.id).select('id').single()
      : await supabase.from('sponsors').insert(row).select('id').single()
    setBusy(false)
    if (res.error) setError(friendlyError(res.error))
    else onSaved(res.data.id)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="sp-name">
          <Input id="sp-name" required value={form.name} onChange={(e) => up('name', e.target.value)} />
        </Field>
        <Field label="Status" htmlFor="sp-status">
          <Select id="sp-status" value={form.status} onChange={(e) => up('status', e.target.value)}>
            {SPONSOR_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </Field>
        <Field label="Support" htmlFor="sp-type">
          <Select id="sp-type" value={form.support_type} onChange={(e) => up('support_type', e.target.value)}>
            {SPONSOR_SUPPORT.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </Field>
        {form.support_type !== 'in_kind' && (
          <Field label="Amount ($)" htmlFor="sp-amount">
            <Input id="sp-amount" inputMode="decimal" value={form.amount} onChange={(e) => up('amount', e.target.value)} placeholder="e.g. 500" />
          </Field>
        )}
        {form.support_type !== 'cash' && (
          <Field label="What they give in-kind" htmlFor="sp-kind">
            <Input id="sp-kind" value={form.in_kind_description} onChange={(e) => up('in_kind_description', e.target.value)} placeholder="e.g. Tools, parts, machining time" />
          </Field>
        )}
      </div>
      <Field label="Notes" htmlFor="sp-notes" hint="Visible to all members. Put contact details in Contacts instead.">
        <Textarea id="sp-notes" value={form.notes} onChange={(e) => up('notes', e.target.value)} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : sponsor ? 'Save' : 'Add sponsor'}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
