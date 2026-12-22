import { ApiError } from '../types'
import type {
  ApplicationDetail,
  ApplicationEvent,
  ApplicationList,
  ApplicationOut,
  ApplicationStatus,
} from '../lib/applications'
import type { FollowUpDetail, FollowUpList } from '../lib/followUps'
import type { NotificationOut, NotificationPage } from '../lib/notifications'
import type {
  AllowedSender,
  AllowedSenderList,
  ArchiveResult,
  EmailList,
  EmailOut,
  EmailProcessResult,
  LinkedApplication,
} from '../lib/emails'
import { samplePreview } from '../data/emailsSample'
import { demoState, delay, nextId, nowIso } from './state'
import { extraArchivedIds } from './extra'

type WorkContext = {
  query: Record<string, string>
  params: Record<string, string>
  body: unknown
  raw?: { data: Blob; contentType: string }
}

type WorkRoute = {
  method: string
  pattern: RegExp
  run: (ctx: WorkContext) => Promise<unknown> | unknown
}

function route(
  method: string,
  template: string,
  run: (ctx: WorkContext) => Promise<unknown> | unknown,
): WorkRoute {
  const pattern = new RegExp(
    '^' + template.replace(/:[A-Za-z]+/g, (part) => `(?<${part.slice(1)}>[^/]+)`) + '$',
  )
  return { method, pattern, run }
}

function queryBool(query: Record<string, string>, key: string): boolean {
  return query[key] === 'true'
}

function queryInt(query: Record<string, string>, key: string, fallback: number): number {
  const raw = query[key]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  return Number.isFinite(value) ? Math.trunc(value) : fallback
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const applicationStatuses: ApplicationStatus[] = [
  'applied',
  'under_review',
  'assessment',
  'interview',
  'offer',
  'rejected',
  'withdrawn',
]

function isApplicationStatus(value: unknown): value is ApplicationStatus {
  return typeof value === 'string' && applicationStatuses.includes(value as ApplicationStatus)
}

function toApplicationOut(app: ApplicationDetail): ApplicationOut {
  return {
    id: app.id,
    job_id: app.job_id,
    status: app.status,
    applied_at: app.applied_at,
    notes: app.notes,
    archived_at: app.archived_at ?? null,
    job: { ...app.job },
  }
}

function listApplications(query: Record<string, string>): ApplicationList {
  const archived = queryBool(query, 'archived')
  const status = query.status ?? ''
  const search = (query.q ?? '').trim().toLowerCase()
  const matching = demoState.applications.filter((app) =>
    archived ? app.archived_at != null : app.archived_at == null,
  )
  const ordered = archived
    ? [...matching].sort(
        (a, b) =>
          Date.parse(b.archived_at ?? '') - Date.parse(a.archived_at ?? '') || b.id - a.id,
      )
    : matching
  const filtered = ordered.filter((app) => {
    if (status !== '' && app.status !== status) return false
    if (search !== '') {
      const title = app.job.title.toLowerCase()
      const company = (app.job.company ?? '').toLowerCase()
      if (!title.includes(search) && !company.includes(search)) return false
    }
    return true
  })
  const limit = Math.max(0, queryInt(query, 'limit', 25))
  const offset = Math.max(0, queryInt(query, 'offset', 0))
  return {
    items: filtered.slice(offset, offset + limit).map(toApplicationOut),
    total: filtered.length,
    limit,
    offset,
  }
}

function findApplication(idText: string): ApplicationDetail {
  const id = Number(idText)
  const app = demoState.applications.find((item) => item.id === id)
  if (app === undefined) throw new ApiError(404, 'Not found.')
  return app
}

function allEvents(): ApplicationEvent[] {
  return demoState.applications.flatMap((app) => app.events)
}

function nextEventId(): number {
  return nextId(allEvents())
}

function createApplication(body: unknown): ApplicationDetail {
  if (!isRecord(body) || typeof body.job_id !== 'number') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  const job = demoState.jobs.find((item) => item.id === body.job_id)
  if (job === undefined) throw new ApiError(404, 'Not found.')
  const existing = demoState.applications.find((item) => item.job_id === job.id)
  if (existing !== undefined) {
    throw new ApiError(
      409,
      existing.archived_at != null
        ? 'This job has an archived application. Restore it instead.'
        : 'Application already exists for this job',
    )
  }
  const status: ApplicationStatus =
    body.status === undefined
      ? 'applied'
      : isApplicationStatus(body.status)
        ? body.status
        : (() => {
            throw new ApiError(422, 'Some fields are invalid.')
          })()
  let notes: string | null = null
  if (body.notes !== undefined && body.notes !== null) {
    if (typeof body.notes !== 'string') throw new ApiError(422, 'Some fields are invalid.')
    notes = body.notes
  }
  const now = nowIso()
  const id = nextId(demoState.applications)
  const detail: ApplicationDetail = {
    id,
    job_id: job.id,
    status,
    applied_at: now,
    notes,
    archived_at: null,
    job: {
      id: job.id,
      title: job.title,
      company: job.company,
      url: job.url,
      source: job.source,
    },
    events: [
      {
        id: nextEventId(),
        from_status: null,
        to_status: status,
        changed_at: now,
        source: 'manual',
        email_id: null,
      },
    ],
  }
  demoState.applications.unshift(detail)
  job.application_id = id
  return detail
}

function patchApplication(idText: string, body: unknown): ApplicationDetail {
  const app = findApplication(idText)
  if (app.archived_at != null) {
    throw new ApiError(409, 'This application is archived. Restore it first.')
  }
  if (!isRecord(body)) throw new ApiError(422, 'Some fields are invalid.')
  if ('status' in body && !isApplicationStatus(body.status)) {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if ('notes' in body && body.notes !== null && typeof body.notes !== 'string') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if ('status' in body) {
    const next = body.status as ApplicationStatus
    if (next !== app.status) {
      app.events.push({
        id: nextEventId(),
        from_status: app.status,
        to_status: next,
        changed_at: nowIso(),
        source: 'manual',
        email_id: null,
      })
      app.status = next
    }
  }
  if ('notes' in body) {
    app.notes = body.notes as string | null
  }
  return app
}

function archiveApplications(body: unknown): ArchiveResult {
  if (
    !isRecord(body) ||
    !Array.isArray(body.ids) ||
    !body.ids.every((id) => typeof id === 'number') ||
    typeof body.archived !== 'boolean'
  ) {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  const updated: number[] = []
  const notFound: number[] = []
  const seen = new Set<number>()
  for (const id of body.ids as number[]) {
    if (seen.has(id)) continue
    seen.add(id)
    const app = demoState.applications.find((item) => item.id === id)
    if (app === undefined) {
      notFound.push(id)
    } else {
      app.archived_at = body.archived ? nowIso() : null
      updated.push(id)
    }
  }
  return { updated, not_found: notFound }
}

function deleteApplication(idText: string): undefined {
  const app = findApplication(idText)
  if (
    app.archived_at == null &&
    (app.events.length !== 1 || app.events[0].source !== 'manual')
  ) {
    throw new ApiError(
      409,
      'This application has history. Archive it instead, or set its status to withdrawn.',
    )
  }
  const index = demoState.applications.findIndex((item) => item.id === app.id)
  demoState.applications.splice(index, 1)
  for (let i = demoState.followUps.length - 1; i >= 0; i -= 1) {
    if (demoState.followUps[i].application_id === app.id) demoState.followUps.splice(i, 1)
  }
  for (const email of demoState.emails) {
    if (email.application !== null && email.application.id === app.id) email.application = null
  }
  const job = demoState.jobs.find((item) => item.id === app.job_id)
  if (job !== undefined) job.application_id = null
  return undefined
}

function undoEvent(eventIdText: string): ApplicationDetail {
  const eventId = Number(eventIdText)
  const app = demoState.applications.find((item) =>
    item.events.some((event) => event.id === eventId),
  )
  if (app === undefined) throw new ApiError(404, 'Not found.')
  if (app.archived_at != null) {
    throw new ApiError(409, 'This application is archived. Restore it first.')
  }
  const event = app.events.find((item) => item.id === eventId)
  if (event === undefined) throw new ApiError(404, 'Not found.')
  let latest = app.events[0]
  for (const item of app.events) {
    const time = Date.parse(item.changed_at)
    const latestTime = Date.parse(latest.changed_at)
    if (time > latestTime || (time === latestTime && item.id > latest.id)) latest = item
  }
  if (
    latest.id !== event.id ||
    event.source !== 'email' ||
    event.from_status === null
  ) {
    throw new ApiError(409, 'This event cannot be undone.')
  }
  const current = app.status
  const previous = event.from_status
  app.status = previous
  app.events.push({
    id: nextEventId(),
    from_status: current,
    to_status: previous,
    changed_at: nowIso(),
    source: 'undo',
    email_id: null,
  })
  return app
}

function followUpDetail(item: FollowUpDetail): FollowUpDetail {
  const app = demoState.applications.find((entry) => entry.id === item.application_id)
  const today = new Date().toISOString().slice(0, 10)
  return {
    ...item,
    is_overdue: item.status === 'pending' && item.due_date !== null && item.due_date < today,
    application:
      app === undefined
        ? { ...item.application }
        : {
            application_id: app.id,
            application_status: app.status,
            job_title: app.job.title,
            job_company: app.job.company,
          },
  }
}

function listFollowUps(query: Record<string, string>): FollowUpList {
  const status = query.status ?? ''
  const overdue = queryBool(query, 'overdue')
  const archivedIds = new Set(
    demoState.applications.filter((app) => app.archived_at != null).map((app) => app.id),
  )
  const filtered = demoState.followUps.map(followUpDetail).filter((item) => {
    if (archivedIds.has(item.application_id)) return false
    if (status !== '' && item.status !== status) return false
    if (overdue && !item.is_overdue) return false
    return true
  })
  const limit = Math.max(0, queryInt(query, 'limit', 25))
  const offset = Math.max(0, queryInt(query, 'offset', 0))
  return {
    items: filtered.slice(offset, offset + limit),
    total: filtered.length,
    limit,
    offset,
  }
}

function findFollowUp(idText: string): FollowUpDetail {
  const id = Number(idText)
  const item = demoState.followUps.find((entry) => entry.id === id)
  if (item === undefined) throw new ApiError(404, 'Not found.')
  return item
}

function createFollowUp(body: unknown): FollowUpDetail {
  if (!isRecord(body) || typeof body.application_id !== 'number' || typeof body.title !== 'string') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if (
    body.due_date !== undefined &&
    body.due_date !== null &&
    typeof body.due_date !== 'string'
  ) {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  const app = demoState.applications.find((entry) => entry.id === body.application_id)
  if (app === undefined) throw new ApiError(404, 'Not found.')
  if (app.archived_at != null) {
    throw new ApiError(409, 'This application is archived. Restore it first.')
  }
  const dueDate = typeof body.due_date === 'string' ? body.due_date : null
  const detail: FollowUpDetail = {
    id: nextId(demoState.followUps),
    application_id: app.id,
    title: body.title,
    due_date: dueDate,
    status: 'pending',
    completed_at: null,
    created_at: nowIso(),
    is_overdue: false,
    application: {
      application_id: app.id,
      application_status: app.status,
      job_title: app.job.title,
      job_company: app.job.company,
    },
  }
  demoState.followUps.unshift(detail)
  return followUpDetail(detail)
}

function patchFollowUp(idText: string, body: unknown): FollowUpDetail {
  const item = findFollowUp(idText)
  if (!isRecord(body)) throw new ApiError(422, 'Some fields are invalid.')
  if ('title' in body && typeof body.title !== 'string') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if ('due_date' in body && body.due_date !== null && typeof body.due_date !== 'string') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if ('status' in body && body.status !== 'pending' && body.status !== 'completed') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if ('title' in body) item.title = body.title as string
  if ('due_date' in body) item.due_date = body.due_date as string | null
  if ('status' in body) {
    if (body.status === 'completed') {
      if (item.status !== 'completed') item.completed_at = nowIso()
      item.status = 'completed'
    } else {
      item.status = 'pending'
      item.completed_at = null
    }
  }
  return followUpDetail(item)
}

function deleteFollowUp(idText: string): undefined {
  const item = findFollowUp(idText)
  const index = demoState.followUps.findIndex((entry) => entry.id === item.id)
  demoState.followUps.splice(index, 1)
  return undefined
}

function listNotifications(query: Record<string, string>): NotificationPage {
  const unread = queryBool(query, 'unread')
  const filtered = demoState.notifications.filter((item) => (unread ? !item.is_read : true))
  const limit = Math.max(0, queryInt(query, 'limit', 25))
  const offset = Math.max(0, queryInt(query, 'offset', 0))
  return {
    items: filtered.slice(offset, offset + limit),
    total: filtered.length,
    unread_count: demoState.notifications.filter((item) => !item.is_read).length,
    limit,
    offset,
  }
}

function patchNotification(idText: string, body: unknown): NotificationOut {
  const id = Number(idText)
  const item = demoState.notifications.find((entry) => entry.id === id)
  if (item === undefined) throw new ApiError(404, 'Not found.')
  if (!isRecord(body) || typeof body.is_read !== 'boolean') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  item.is_read = body.is_read
  return item
}

const archivedIds = new Set<number>(extraArchivedIds)
let emailCapUsed = 0
let emailClassIndex = 0
const emailClasses = ['confirmation', 'interview', 'info_request', 'assessment'] as const

function listEmails(query: Record<string, string>): EmailList {
  const archived = queryBool(query, 'archived')
  const kind = query.kind ?? ''
  const status = query.status ?? ''
  const emailClass = query.class ?? ''
  const linkedRaw = query.linked
  const linked = linkedRaw === undefined || linkedRaw === '' ? null : linkedRaw === 'true'
  const filtered = demoState.emails.filter((email) => {
    const isArchived = archivedIds.has(email.id)
    if (archived ? !isArchived : isArchived) return false
    if (kind !== '' && email.kind !== kind) return false
    if (status !== '' && email.status !== status) return false
    if (emailClass !== '' && email.class !== emailClass) return false
    if (linked !== null && (email.application !== null) !== linked) return false
    return true
  })
  const sorted = [...filtered].sort(
    (a, b) => Date.parse(b.received_at) - Date.parse(a.received_at) || b.id - a.id,
  )
  const limit = Math.max(0, queryInt(query, 'limit', 25))
  const offset = Math.max(0, queryInt(query, 'offset', 0))
  return {
    items: sorted.slice(offset, offset + limit),
    total: sorted.length,
    limit,
    offset,
  }
}

function findEmail(idText: string): EmailOut {
  const id = Number(idText)
  const email = demoState.emails.find((entry) => entry.id === id)
  if (email === undefined) throw new ApiError(404, 'Not found.')
  return email
}

function archiveEmails(body: unknown): ArchiveResult {
  if (
    !isRecord(body) ||
    !Array.isArray(body.ids) ||
    !body.ids.every((id) => typeof id === 'number') ||
    typeof body.archived !== 'boolean'
  ) {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  const updated: number[] = []
  const notFound: number[] = []
  for (const id of body.ids as number[]) {
    if (demoState.emails.some((email) => email.id === id)) {
      if (body.archived) archivedIds.add(id)
      else archivedIds.delete(id)
      updated.push(id)
    } else {
      notFound.push(id)
    }
  }
  return { updated, not_found: notFound }
}

function linkEmail(idText: string, body: unknown): EmailOut {
  const email = findEmail(idText)
  if (
    !isRecord(body) ||
    !('application_id' in body) ||
    (body.application_id !== null && typeof body.application_id !== 'number')
  ) {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if (body.application_id === null) {
    email.application = null
    return email
  }
  const app = demoState.applications.find((entry) => entry.id === body.application_id)
  if (app === undefined) throw new ApiError(404, 'Not found.')
  if (app.archived_at != null) {
    throw new ApiError(409, 'This application is archived. Restore it first.')
  }
  const linked: LinkedApplication = {
    id: app.id,
    status: app.status,
    job_title: app.job.title,
    company: app.job.company,
  }
  email.application = linked
  return email
}

async function processEmails(query: Record<string, string>): Promise<EmailProcessResult> {
  await delay(950)
  const limit = Math.max(0, queryInt(query, 'limit', 10))
  const candidates = demoState.emails
    .filter(
      (email) =>
        !archivedIds.has(email.id) &&
        email.kind === 'application' &&
        email.status === 'unprocessed',
    )
    .slice(0, limit)
  const usedBefore = emailCapUsed
  for (const email of candidates) {
    email.status = 'processed'
    email.class = emailClasses[emailClassIndex % emailClasses.length]
    emailClassIndex += 1
  }
  const processed = candidates.length
  emailCapUsed = usedBefore + processed
  return {
    requested: limit,
    processed,
    jobs_created: 0,
    jobs_duplicate: 0,
    classified: processed,
    auto_status_changed: 0,
    needs_review: processed,
    errored: 0,
    skipped_by_cap: 0,
    stopped_reason: null,
    cap: {
      limit: 50,
      used_before: usedBefore,
      remaining_after: Math.max(0, 50 - emailCapUsed),
    },
  }
}

async function syncEmails(): Promise<{ run_id: number }> {
  await delay(650)
  return { run_id: nextId(demoState.hunts) }
}

function listAllowedSenders(): AllowedSenderList {
  return {
    items: demoState.allowedSenders,
    total: demoState.allowedSenders.length,
  }
}

function createAllowedSender(body: unknown): AllowedSender {
  if (!isRecord(body) || typeof body.sender !== 'string' || typeof body.kind !== 'string') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if (body.kind !== 'application' && body.kind !== 'job_alert') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  const sender = body.sender.trim()
  if (!sender.includes('@')) throw new ApiError(422, 'Some fields are invalid.')
  if (
    demoState.allowedSenders.some(
      (entry) => entry.sender.toLowerCase() === sender.toLowerCase(),
    )
  ) {
    throw new ApiError(409, 'That sender is already in the list.')
  }
  const item: AllowedSender = {
    id: nextId(demoState.allowedSenders),
    sender,
    kind: body.kind,
    enabled: true,
  }
  demoState.allowedSenders.push(item)
  return item
}

function patchAllowedSender(idText: string, body: unknown): AllowedSender {
  const id = Number(idText)
  const item = demoState.allowedSenders.find((entry) => entry.id === id)
  if (item === undefined) throw new ApiError(404, 'Not found.')
  if (!isRecord(body) || typeof body.enabled !== 'boolean') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  item.enabled = body.enabled
  return item
}

export const workRoutes: WorkRoute[] = [
  route('GET', '/applications', ({ query }) => listApplications(query)),
  route('POST', '/applications/archive', ({ body }) => archiveApplications(body)),
  route('POST', '/applications', ({ body }) => createApplication(body)),
  route('GET', '/applications/:id', ({ params }) => findApplication(params.id)),
  route('PATCH', '/applications/:id', ({ params, body }) => patchApplication(params.id, body)),
  route('DELETE', '/applications/:id', ({ params }) => deleteApplication(params.id)),
  route('POST', '/application-events/:eventId/undo', ({ params }) => undoEvent(params.eventId)),
  route('GET', '/follow-ups', ({ query }) => listFollowUps(query)),
  route('POST', '/follow-ups', ({ body }) => createFollowUp(body)),
  route('PATCH', '/follow-ups/:id', ({ params, body }) => patchFollowUp(params.id, body)),
  route('DELETE', '/follow-ups/:id', ({ params }) => deleteFollowUp(params.id)),
  route('GET', '/notifications', ({ query }) => listNotifications(query)),
  route('PATCH', '/notifications/:id', ({ params, body }) => patchNotification(params.id, body)),
  route('GET', '/emails', ({ query }) => listEmails(query)),
  route('POST', '/emails/archive', ({ body }) => archiveEmails(body)),
  route('POST', '/emails/process', ({ query }) => processEmails(query)),
  route('POST', '/emails/sync', () => syncEmails()),
  route('POST', '/emails/sync/preview', () => structuredClone(samplePreview)),
  route('GET', '/emails/:id', ({ params }) => findEmail(params.id)),
  route('PATCH', '/emails/:id', ({ params, body }) => linkEmail(params.id, body)),
  route('GET', '/allowed-senders', () => listAllowedSenders()),
  route('POST', '/allowed-senders', ({ body }) => createAllowedSender(body)),
  route('PATCH', '/allowed-senders/:id', ({ params, body }) => patchAllowedSender(params.id, body)),
]
