import { useRef, useState, type FormEvent } from 'react'
import { friendlyError } from '../lib/errors'
import { addFileProof, addLinkProof, PROOF_ACCEPT } from '../lib/proof'
import { useDirectory } from '../lib/session'
import { Alert, Button, cx, Input } from './ui'

/** Add proof to a task: upload a photo/file, or paste a link. */
export default function ProofUploader({ taskId, onAdded, onCancel, compact = false }: {
  taskId: string
  onAdded: () => void
  onCancel?: () => void
  compact?: boolean
}) {
  const { me } = useDirectory()
  const [mode, setMode] = useState<'file' | 'link'>('file')
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState('')
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (mode === 'file' && !file) return setError('Choose a photo or file first.')
    if (mode === 'link' && !url.trim()) return setError('Paste a link first.')
    setBusy(true)
    try {
      if (mode === 'file') await addFileProof(taskId, file!, caption, me.id)
      else await addLinkProof(taskId, url, caption, me.id)
      setFile(null)
      setUrl('')
      setCaption('')
      if (fileInput.current) fileInput.current.value = ''
      onAdded()
    } catch (err) {
      setError(friendlyError(err))
    }
    setBusy(false)
  }

  const tab = (m: 'file' | 'link', label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      onClick={() => setMode(m)}
      className={cx('rounded-md px-3 py-1 text-xs font-medium', mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600')}
    >
      {label}
    </button>
  )

  return (
    <form onSubmit={submit} className={cx('space-y-2', !compact && 'rounded-lg border border-slate-200 bg-slate-50 p-3')}>
      <div role="tablist" className="inline-flex gap-1 rounded-lg bg-slate-200/70 p-1">
        {tab('file', '📷 Photo / file')}
        {tab('link', '🔗 Link')}
      </div>
      {mode === 'file' ? (
        <input
          ref={fileInput}
          type="file"
          accept={PROOF_ACCEPT}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white"
          aria-label="Photo or file"
        />
      ) : (
        <Input type="url" inputMode="url" placeholder="https://… (photo album, video, doc, post)" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Link" />
      )}
      <Input placeholder="Caption (optional), e.g. “Harness after continuity test”" value={caption} onChange={(e) => setCaption(e.target.value)} aria-label="Caption" maxLength={200} />
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>{busy ? 'Saving…' : 'Add proof'}</Button>
        {onCancel && <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>}
      </div>
      <p className="text-[11px] text-slate-500">Photos, PDFs up to 10 MB, or any link. Everyone in the club can see proof.</p>
    </form>
  )
}
