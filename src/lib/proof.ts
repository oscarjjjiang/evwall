import { supabase } from './supabase'
import type { TaskProof } from './types'

export const PROOF_BUCKET = 'task-proof'
export const MAX_PROOF_BYTES = 10 * 1024 * 1024
export const PROOF_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/heic,application/pdf'

/** Upload a file to Storage, then record it. Cleans up the file if recording fails. */
export async function addFileProof(taskId: string, file: File, caption: string, userId: string) {
  if (file.size > MAX_PROOF_BYTES) throw new Error('That file is over 10 MB. Try a smaller photo or a link instead.')
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '')
  // The folder name is the task id: Storage policies use it to check permission.
  const path = `${taskId}/${crypto.randomUUID()}.${ext}`
  const up = await supabase.storage.from(PROOF_BUCKET).upload(path, file, { contentType: file.type })
  if (up.error) throw up.error
  const { error } = await supabase
    .from('task_proof')
    .insert({ task_id: taskId, kind: 'file', storage_path: path, caption: caption.trim(), uploaded_by: userId })
  if (error) {
    await supabase.storage.from(PROOF_BUCKET).remove([path])
    throw error
  }
}

export async function addLinkProof(taskId: string, url: string, caption: string, userId: string) {
  let clean = url.trim()
  if (!/^https?:\/\//i.test(clean)) clean = `https://${clean}`
  const { error } = await supabase
    .from('task_proof')
    .insert({ task_id: taskId, kind: 'url', url: clean, caption: caption.trim(), uploaded_by: userId })
  if (error) throw error
}

export async function deleteProof(proof: TaskProof) {
  const { error } = await supabase.from('task_proof').delete().eq('id', proof.id)
  if (error) throw error
  if (proof.storage_path) await supabase.storage.from(PROOF_BUCKET).remove([proof.storage_path])
}

/** Short-lived links for private files (the bucket is not public). */
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {}
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrls(paths, 60 * 60)
  if (error) throw error
  return Object.fromEntries(data.filter((d) => d.signedUrl && d.path).map((d) => [d.path as string, d.signedUrl as string]))
}

export const isImagePath = (p: string) => /\.(jpe?g|png|webp|gif)$/i.test(p)
