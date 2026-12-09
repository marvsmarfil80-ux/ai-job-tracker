import { api } from './api'
import type { Tone } from './hunt'
import type { ApplicationList, ApplicationOut } from './applications'

export type EmailKind = 'job_alert' | 'application'

export type EmailStatus = 'unprocessed' | 'processed' | 'error'

export type EmailClass =
  | 'confirmation'
  | 'interview'
  | 'assessment'
  | 'info_request'
  | 'rejection'
  | 'offer'

export type MatchReason = 'allowed_sender' | 'company' | 'keyword'

export type LinkedApplication = {
  id: number
  status: string
  job_title: string
  company: string | null
}

export type AlertJob = {
  id: number
  title: string
  company: string | null
  url: string
}

export type EmailOut = {
  id: number
  kind: EmailKind
  status: EmailStatus
  class: EmailClass | null
  received_at: string
  sender: string
  subject: string | null
  snippet: string | null
  match_reason: MatchReason | null
  application: LinkedApplication | null
  jobs: AlertJob[]
}

export type EmailList = {
  items: EmailOut[]
  total: number
  limit: number
  offset: number
}

export type CapInfo = {
  limit: number
  used_before: number
  remaining_after: number
}

export type ArchiveResult = {
  updated: number[]
  not_found: number[]
}

export type EmailProcessResult = {
  requested: number
  processed: number
  jobs_created: number
  jobs_duplicate: number
  classified: number
  auto_status_changed: number
  needs_review: number
  errored: number
  skipped_by_cap: number
  stopped_reason: string | null
  cap: CapInfo
}

export type SyncStarted = {
  run_id: number
}

export type EmailPreview = {
  allowed_sender: number
  company: number
  keyword: number
  total_unique: number
  capped: boolean
  since: string
  query_length: number
  broad_filter_enabled: boolean
}

export type AllowedSender = {
  id: number
  sender: string
  kind: EmailKind
  enabled: boolean
}

export type AllowedSenderList = {
  items: AllowedSender[]
  total: number
}

export type LinkedFilter = '' | 'yes' | 'no'

export type EmailFilters = {
  kind: EmailKind | ''
  status: EmailStatus | ''
  emailClass: EmailClass | ''
  linked: LinkedFilter
}

export type EmailCounts = {
  unprocessed: number
  errors: number
  unlinked: number
}

export const EMAIL_PAGE_SIZE = 25

export const PROCESS_LIMIT_MIN = 1

export const PROCESS_LIMIT_MAX = 50

export const PROCESS_LIMIT_DEFAULT = 10

export const emptyEmailFilters: EmailFilters = {
  kind: '',
  status: '',
  emailClass: '',
  linked: '',
}

export const kindOptions: { value: EmailKind; label: string }[] = [
  { value: 'application', label: 'Application' },
  { value: 'job_alert', label: 'Job alert' },
]

export const emailStatusOptions: { value: EmailStatus; label: string }[] = [
  { value: 'unprocessed', label: 'Unprocessed' },
  { value: 'processed', label: 'Processed' },
  { value: 'error', label: 'Error' },
]

export const classOptions: { value: EmailClass; label: string }[] = [
  { value: 'confirmation', label: 'Confirmation' },
  { value: 'interview', label: 'Interview' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'info_request', label: 'Info request' },
  { value: 'rejection', label: 'Rejection' },
  { value: 'offer', label: 'Offer' },
]

export const linkedOptions: { value: 'yes' | 'no'; label: string }[] = [
  { value: 'yes', label: 'Linked' },
  { value: 'no', label: 'Not linked' },
]

export const matchReasonOptions: { value: MatchReason; label: string }[] = [
  { value: 'allowed_sender', label: 'Allowed sender' },
  { value: 'company', label: 'Company match' },
  { value: 'keyword', label: 'Keyword' },
]

const kindTones: Record<EmailKind, Tone> = {
  application: 'info',
  job_alert: 'idle',
}

const statusTones: Record<EmailStatus, Tone> = {
  unprocessed: 'warn',
  processed: 'ok',
  error: 'err',
}

const classTones: Record<EmailClass, Tone> = {
  confirmation: 'idle',
  interview: 'info',
  assessment: 'warn',
  info_request: 'warn',
  rejection: 'err',
  offer: 'ok',
}

function labelFrom(options: { value: string; label: string }[], value: string): string {
  return options.find((option) => option.value === value)?.label ?? value
}

export function emailKindLabel(kind: string): string {
  return labelFrom(kindOptions, kind)
}

export function emailKindTone(kind: string): Tone {
  return kindTones[kind as EmailKind] ?? 'idle'
}

export function emailStatusLabel(status: string): string {
  return labelFrom(emailStatusOptions, status)
}

export function emailStatusTone(status: string): Tone {
  return statusTones[status as EmailStatus] ?? 'idle'
}

export function emailClassTone(emailClass: string | null): Tone {
  if (emailClass === null) return 'idle'
  return classTones[emailClass as EmailClass] ?? 'idle'
}

export function emailClassText(email: EmailOut): string | null {
  if (email.class !== null) return labelFrom(classOptions, email.class)
  if (email.kind === 'application' && email.status === 'processed') return 'No class'
  return null
}

export function matchReasonLabel(reason: string): string {
  return labelFrom(matchReasonOptions, reason)
}

export function isWebUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

export function senderInitial(sender: string): string {
  return sender.trim().charAt(0).toUpperCase() || '?'
}

export function stoppedReasonText(reason: string): string {
  if (reason === 'cap_reached') {
    return 'The daily AI limit for emails was reached. The remaining application emails stay unprocessed until the limit resets (UTC).'
  }
  if (reason === 'rate_limited') return 'Groq is limiting requests right now. Try again later.'
  if (reason === 'groq_unavailable') return 'Groq is not available right now. Try again later.'
  if (reason === 'groq_auth_error') return 'Groq rejected the API key. Check the backend configuration.'
  return `Processing stopped early: ${reason}`
}

export function fetchEmails(filters: EmailFilters, offset: number, trash = false): Promise<EmailList> {
  return api.get<EmailList>('/emails', {
    kind: filters.kind || undefined,
    status: filters.status || undefined,
    class: filters.emailClass || undefined,
    linked: filters.linked === '' ? undefined : filters.linked === 'yes',
    archived: trash ? true : undefined,
    limit: EMAIL_PAGE_SIZE,
    offset,
  })
}

export function setEmailsArchived(ids: number[], archived: boolean): Promise<ArchiveResult> {
  return api.post<ArchiveResult>('/emails/archive', { ids, archived })
}

export async function fetchEmailCounts(): Promise<EmailCounts> {
  const [unprocessed, errors, unlinked] = await Promise.all([
    api.get<EmailList>('/emails', { status: 'unprocessed', limit: 1 }),
    api.get<EmailList>('/emails', { status: 'error', limit: 1 }),
    api.get<EmailList>('/emails', { kind: 'application', linked: false, limit: 1 }),
  ])
  return { unprocessed: unprocessed.total, errors: errors.total, unlinked: unlinked.total }
}

export function fetchEmail(id: number): Promise<EmailOut> {
  return api.get<EmailOut>(`/emails/${id}`)
}

export function linkEmail(id: number, applicationId: number | null): Promise<EmailOut> {
  return api.patch<EmailOut>(`/emails/${id}`, { application_id: applicationId })
}

export function processEmails(limit: number): Promise<EmailProcessResult> {
  return api.post<EmailProcessResult>(`/emails/process?limit=${limit}`)
}

export function startEmailSync(): Promise<SyncStarted> {
  return api.post<SyncStarted>('/emails/sync')
}

export function previewEmailSync(): Promise<EmailPreview> {
  return api.post<EmailPreview>('/emails/sync/preview')
}

export function fetchAllowedSenders(): Promise<AllowedSenderList> {
  return api.get<AllowedSenderList>('/allowed-senders')
}

export function addAllowedSender(sender: string, kind: EmailKind): Promise<AllowedSender> {
  return api.post<AllowedSender>('/allowed-senders', { sender, kind })
}

export function setAllowedSenderEnabled(id: number, enabled: boolean): Promise<AllowedSender> {
  return api.patch<AllowedSender>(`/allowed-senders/${id}`, { enabled })
}

export async function fetchLinkableApplications(): Promise<ApplicationOut[]> {
  const items: ApplicationOut[] = []
  for (let round = 0; round < 8; round += 1) {
    const page = await api.get<ApplicationList>('/applications', { limit: 25, offset: items.length })
    items.push(...page.items)
    if (page.items.length === 0 || items.length >= page.total) break
  }
  return items
}

export function parseSender(raw: string): { name: string; address: string } {
  const trimmed = raw.trim()
  const match = trimmed.match(/^(.*?)\s*<([^>]+)>$/)
  if (match) {
    const name = (match[1] ?? '').replace(/^"+|"+$/g, '').trim()
    const address = (match[2] ?? '').trim()
    return { name: name || address, address }
  }
  return { name: trimmed, address: trimmed }
}

export function emailStatusText(status: string): string {
  if (status === 'processed') return 'Processed'
  if (status === 'unprocessed') return 'Not processed yet'
  if (status === 'error') return 'Failed'
  return status
}

export function emailErrorText(email: EmailOut): { title: string; detail: string } {
  if (email.kind === 'job_alert') {
    return {
      title: 'Could not read this job alert',
      detail: 'It has no job links or no readable job titles, so no jobs were taken from it.',
    }
  }
  if (email.match_reason === null) {
    return {
      title: 'This email did not match the filter',
      detail: 'It matched no allowed sender, company name or keyword phrase, so it was not sent to the AI.',
    }
  }
  return {
    title: 'Could not classify this email',
    detail: 'The AI did not return a valid answer, so this email was not classified.',
  }
}

export const ALLOWED_SENDERS_DESCRIPTION =
  'Exact email addresses only. Emails from enabled senders are always imported. Other emails are imported only when the email filter in Settings is on. Senders cannot be deleted. Turn one off to stop importing from it.'