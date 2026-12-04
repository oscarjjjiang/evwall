import type { Database } from './database.types'

type Tables = Database['public']['Tables']
type Enums = Database['public']['Enums']

export type Profile = Tables['profiles']['Row']
export type Track = Tables['tracks']['Row']
export type TrackMember = Tables['track_members']['Row']
export type Task = Tables['tasks']['Row']
export type TaskInsert = Tables['tasks']['Insert']
export type TaskLink = Tables['task_links']['Row']
export type TaskProof = Tables['task_proof']['Row']
export type TaskEvent = Tables['task_events']['Row']
export type Sponsor = Tables['sponsors']['Row']
export type SponsorContact = Tables['sponsor_contacts']['Row']
export type Meeting = Tables['meetings']['Row']
export type Course = Tables['courses']['Row']
export type CourseItem = Tables['course_items']['Row']
export type ClubSettings = Tables['club_settings']['Row']

export type Role = Enums['app_role']
export type Team = Enums['team_kind']
export type Stage = Enums['task_stage']
export type SponsorStatus = Enums['sponsor_status']
export type SponsorSupport = Enums['sponsor_support']

export const STAGES: { id: Stage; label: string; hint: string }[] = [
  { id: 'not_started', label: 'Not started', hint: 'Planned, nobody has begun yet' },
  { id: 'in_progress', label: 'In progress', hint: 'Someone is working on it' },
  { id: 'in_review', label: 'In review', hint: 'Work is done, waiting for a check' },
  { id: 'done', label: 'Done', hint: 'Finished, with proof attached' },
]
export const stageLabel = (s: Stage) => STAGES.find((x) => x.id === s)!.label
export const stageIndex = (s: Stage) => STAGES.findIndex((x) => x.id === s)

export const ROLES: { id: Role; label: string }[] = [
  { id: 'member', label: 'Member' },
  { id: 'lead', label: 'Lead' },
  { id: 'admin', label: 'Admin' },
]
export const TEAMS: { id: Team; label: string }[] = [
  { id: 'senior', label: 'Senior' },
  { id: 'junior', label: 'Junior' },
]

export const SPONSOR_STATUSES: { id: SponsorStatus; label: string }[] = [
  { id: 'prospect', label: 'Prospect' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'committed', label: 'Committed' },
  { id: 'received', label: 'Received' },
  { id: 'thanked', label: 'Thanked' },
]
export const SPONSOR_SUPPORT: { id: SponsorSupport; label: string }[] = [
  { id: 'cash', label: 'Cash' },
  { id: 'in_kind', label: 'In-kind' },
  { id: 'both', label: 'Cash + in-kind' },
]
