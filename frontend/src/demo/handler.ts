import { ApiError } from '../types'
import type {
  DashboardSummary,
  HuntList,
  HuntRun,
  HuntStep,
  JobList,
  JobOut,
  ProfileOut,
  ScoreRunResult,
  SourceInfo,
  SourceList,
} from '../types'
import type { SettingEntry, SettingsOut } from '../lib/settings'
import { settingSections } from '../lib/settings'
import { resumeDraftSample } from '../data/profileSample'
import { delay, demoState, nextId, nowIso } from './state'
import { workRoutes } from './handlerWork'

type DemoOptions = {
  query?: Record<string, string | number | boolean | null | undefined>
  body?: unknown
  raw?: { data: Blob; contentType: string }
}

type DemoContext = {
  query: Record<string, string>
  params: Record<string, string>
  body: unknown
  raw?: { data: Blob; contentType: string }
}

type DemoRoute = {
  method: string
  pattern: RegExp
  run: (ctx: DemoContext) => Promise<unknown> | unknown
}

function route(
  method: string,
  template: string,
  run: (ctx: DemoContext) => Promise<unknown> | unknown,
): DemoRoute {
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

function summary(): DashboardSummary {
  const apps = demoState.applications.filter((app) => app.archived_at == null)
  const appIds = new Set(apps.map((app) => app.id))
  return {
    total_applications: apps.length,
    interviews: apps.filter((app) => app.status === 'interview').length,
    pending_follow_ups: demoState.followUps.filter(
      (item) => item.status === 'pending' && appIds.has(item.application_id),
    ).length,
    jobs_discovered: demoState.jobs.filter((job) => job.dismissed_at === null).length,
    recommended_jobs: demoState.jobs.filter(
      (job) =>
        job.verdict === 'apply' && job.dismissed_at === null && job.application_id === null,
    ).length,
  }
}

function sortJobs(items: JobOut[], sort: string): JobOut[] {
  const copy = [...items]
  const byTime = (value: string | null): number => (value === null ? -Infinity : Date.parse(value))
  if (sort === 'score_asc') {
    return copy.sort(
      (a, b) =>
        (a.score ?? Infinity) - (b.score ?? Infinity) ||
        (a.id > b.id ? -1 : a.id < b.id ? 1 : 0),
    )
  }
  if (sort === 'newest') {
    return copy.sort((a, b) => byTime(b.created_at) - byTime(a.created_at) || b.id - a.id)
  }
  if (sort === 'oldest') {
    return copy.sort((a, b) => byTime(a.created_at) - byTime(b.created_at) || a.id - b.id)
  }
  if (sort === 'published_desc') {
    return copy.sort(
      (a, b) => (byTime(b.published) || -Infinity) - (byTime(a.published) || -Infinity) || b.id - a.id,
    )
  }
  if (sort === 'published_asc') {
    return copy.sort(
      (a, b) => (byTime(a.published) || -Infinity) - (byTime(b.published) || -Infinity) || a.id - b.id,
    )
  }
  if (sort === 'title_asc') {
    return copy.sort((a, b) => a.title.localeCompare(b.title) || a.id - b.id)
  }
  if (sort === 'title_desc') {
    return copy.sort((a, b) => b.title.localeCompare(a.title) || b.id - a.id)
  }
  return copy.sort(
    (a, b) =>
      (b.score ?? -Infinity) - (a.score ?? -Infinity) ||
      (a.id > b.id ? -1 : a.id < b.id ? 1 : 0),
  )
}

function listJobs(query: Record<string, string>): JobList {
  const dismissed = queryBool(query, 'dismissed')
  const minScore = query.min_score === undefined || query.min_score === '' ? null : Number(query.min_score)
  const source = query.source ?? ''
  const verdict = query.verdict ?? ''
  const pipeline = query.pipeline_status ?? ''
  const search = (query.q ?? '').trim().toLowerCase()
  const awaitingApply = queryBool(query, 'awaiting_apply')
  const hasApplicationRaw = query.has_application
  const hasApplication =
    hasApplicationRaw === undefined || hasApplicationRaw === '' ? null : hasApplicationRaw === 'true'
  const sort = query.sort ?? ''

  const filtered = demoState.jobs.filter((job) => {
    if (dismissed) {
      if (job.dismissed_at === null) return false
    } else if (job.dismissed_at !== null) {
      return false
    }
    if (minScore !== null && (job.score === null || job.score < minScore)) return false
    if (source !== '' && job.source !== source) return false
    if (verdict !== '' && job.verdict !== verdict) return false
    if (pipeline !== '' && job.pipeline_status !== pipeline) return false
    if (search !== '') {
      const title = job.title.toLowerCase()
      const company = (job.company ?? '').toLowerCase()
      if (!title.includes(search) && !company.includes(search)) return false
    }
    if (awaitingApply && !(job.opened_at !== null && job.application_id === null)) return false
    if (hasApplication !== null && (job.application_id !== null) !== hasApplication) return false
    return true
  })

  const sorted = sortJobs(filtered, sort)
  const limit = Math.max(0, queryInt(query, 'limit', 25))
  const offset = Math.max(0, queryInt(query, 'offset', 0))
  return {
    items: sorted.slice(offset, offset + limit),
    total: sorted.length,
    limit,
    offset,
  }
}

function findJob(idText: string): JobOut {
  const id = Number(idText)
  const job = demoState.jobs.find((item) => item.id === id)
  if (job === undefined) throw new ApiError(404, 'Job not found.')
  return job
}

function listHunts(query: Record<string, string>): HuntList {
  const limit = Math.max(0, queryInt(query, 'limit', 10))
  const offset = Math.max(0, queryInt(query, 'offset', 0))
  return {
    items: demoState.hunts.slice(offset, offset + limit),
    total: demoState.hunts.length,
    limit,
    offset,
  }
}

async function createHunt(): Promise<HuntRun> {
  await delay(1250)
  const now = nowIso()
  const enabledNames = new Set(
    demoState.sources.filter((source) => source.enabled).map((source) => source.name),
  )
  const revealed: JobOut[] = []
  demoState.hiddenNextHunt = demoState.hiddenNextHunt.filter((job) => {
    if (!enabledNames.has(job.source)) return true
    revealed.push(job)
    return false
  })
  demoState.jobs.push(...revealed)
  const steps: HuntStep[] = demoState.sources
    .filter((source) => source.enabled)
    .map((source) => {
      const fresh = revealed.filter((job) => job.source === source.name).length
      return {
        source: source.name,
        status: 'done',
        found: fresh + 3,
        new: fresh,
        message: null,
      }
    })
  for (const source of demoState.sources) {
    if (source.enabled) source.runs_today += 1
  }
  const hunt: HuntRun = {
    id: nextId(demoState.hunts),
    trigger: 'manual',
    status: 'done',
    started_at: now,
    finished_at: now,
    total_new: revealed.length,
    steps,
  }
  demoState.hunts.unshift(hunt)
  return hunt
}

function listSources(): SourceList {
  return {
    items: demoState.sources,
    total: demoState.sources.length,
  }
}

function demoName(raw: unknown): string {
  if (typeof raw !== 'string') throw new ApiError(422, 'Some fields are invalid.')
  const name = raw.trim()
  if (name.length < 1 || name.length > 40) {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  if ([...name].some((char) => char !== ' ' && /[\s\p{C}\p{Z}]/u.test(char))) {
    throw new ApiError(422, 'Name contains unsupported characters')
  }
  return name
}

function demoSourceName(displayName: string): string {
  let slug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  slug = slug.slice(0, 40).replace(/^_+|_+$/g, '')
  if (slug === '') throw new ApiError(400, 'Name must contain letters or numbers')
  return `rss_${slug}`
}

function demoFeedUrl(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length < 1 || raw.length > 2000) {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  const cleaned = raw.trim()
  if ([...cleaned].some((char) => /[\s\p{C}]/u.test(char)) || cleaned.length > 2000) {
    throw new ApiError(400, 'Feed URL is not valid')
  }
  let url: URL
  try {
    url = new URL(cleaned)
  } catch {
    throw new ApiError(400, 'Feed URL must start with https://')
  }
  if (url.protocol !== 'https:' || url.hostname === '') {
    throw new ApiError(400, 'Feed URL must start with https://')
  }
  if (url.username !== '' || url.password !== '' || (url.port !== '' && url.port !== '443')) {
    throw new ApiError(400, 'Feed URL must not contain a login or a custom port')
  }
  if (url.hostname !== 'example.com' && !url.hostname.endsWith('.example.com')) {
    throw new ApiError(400, 'Demo mode only supports feeds on example.com')
  }
  return cleaned
}

function testSourceFeed(body: unknown) {
  if (!isRecord(body)) throw new ApiError(422, 'Some fields are invalid.')
  const feedUrl = demoFeedUrl(body.feed_url)
  const titles = [
    'Frontend Developer (React)',
    'TypeScript Engineer',
    'UI Engineer',
    'Full Stack Developer',
    'Web Developer',
  ]
  return {
    count: feedUrl.endsWith('/') ? 7 : 6,
    titles,
  }
}

function createSource(body: unknown): SourceInfo {
  if (!isRecord(body)) throw new ApiError(422, 'Some fields are invalid.')
  const name = demoName(body.name)
  const sourceName = demoSourceName(name)
  const duplicate = demoState.sources.some(
    (source) => source.name === sourceName || source.badge.toLowerCase() === name.toLowerCase(),
  )
  if (duplicate) throw new ApiError(409, 'A source with this name already exists')
  demoFeedUrl(body.feed_url)
  const source: SourceInfo = {
    id: nextId(demoState.sources),
    name: sourceName,
    badge: name,
    enabled: true,
    keywords: [],
    max_runs_per_day: null,
    last_run_at: null,
    effective_max_runs_per_day: 4,
    runs_today: 0,
  }
  demoState.sources.push(source)
  return source
}

function patchSource(idText: string, body: unknown): SourceInfo {
  const id = Number(idText)
  const source = demoState.sources.find((item) => item.id === id)
  if (source === undefined) throw new ApiError(404, 'Source not found')
  if (!isRecord(body) || typeof body.enabled !== 'boolean') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  source.enabled = body.enabled
  return source
}

const scoreReasons = [
  'Good match on the requested frontend stack.',
  'Relevant role with a clear scope for the profile.',
  'Partial match that is worth a closer look.',
  'Some overlap, but the responsibilities differ from the target.',
  'Little overlap with the profile and target roles.',
]

const scoreValues = [88, 76, 61, 47, 33, 82, 54, 29]

async function runScore(query: Record<string, string>): Promise<ScoreRunResult> {
  await delay(950)
  const limit = Math.max(0, queryInt(query, 'limit', 10))
  const candidates = demoState.jobs
    .filter((job) => job.pipeline_status === 'new' && job.dismissed_at === null)
    .slice(0, limit)
  const usedBefore = demoState.scoreCapUsed
  candidates.forEach((job, index) => {
    const score = scoreValues[index % scoreValues.length]
    job.score = score
    job.verdict = score >= 70 ? 'apply' : score >= 40 ? 'maybe' : 'skip'
    job.reason = scoreReasons[index % scoreReasons.length]
    job.pipeline_status = 'scored'
  })
  const scored = candidates.length
  demoState.scoreCapUsed = usedBefore + scored
  return {
    requested: limit,
    attempted: scored,
    scored,
    failed: 0,
    errored: 0,
    stopped_reason: null,
    cap: {
      limit: 20,
      used_before: usedBefore,
      remaining_after: Math.max(0, 20 - demoState.scoreCapUsed),
    },
    title_filter: {
      checked: scored,
      filtered_out: 0,
      passed: scored,
    },
  }
}

function updateProfile(body: unknown): ProfileOut {
  if (!isRecord(body) || typeof body.content !== 'string') {
    throw new ApiError(422, 'Some fields are invalid.')
  }
  const content = body.content
  demoState.profile = {
    content,
    updated_at: nowIso(),
    char_count: content.length,
    groq_view: content,
    redactions: { emails: 0, phones: 0, lines: 0 },
    warnings: [],
  }
  return demoState.profile
}

const descriptions: Record<string, string> = {}
for (const section of settingSections) {
  for (const field of section.fields) {
    descriptions[field.key] = field.help
  }
}

function settingsOut(): SettingsOut {
  const settings: Record<string, SettingEntry> = {}
  for (const [key, value] of Object.entries(demoState.settings)) {
    settings[key] = {
      value: Array.isArray(value) ? [...value] : value,
      description: descriptions[key] ?? '',
    }
  }
  return { settings }
}

function updateSettings(body: unknown): SettingsOut {
  if (!isRecord(body)) throw new ApiError(422, 'Some fields are invalid.')
  const store = demoState.settings as unknown as Record<string, unknown>
  for (const [key, value] of Object.entries(body)) {
    if (!(key in store)) throw new ApiError(422, 'Some fields are invalid.')
    const current = store[key]
    if (Array.isArray(current)) {
      if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
        throw new ApiError(422, 'Some fields are invalid.')
      }
    } else if (typeof current === 'number') {
      if (typeof value !== 'number' || !Number.isInteger(value)) {
        throw new ApiError(422, 'Some fields are invalid.')
      }
    } else if (typeof current === 'boolean') {
      if (typeof value !== 'boolean') throw new ApiError(422, 'Some fields are invalid.')
    } else if (typeof current === 'string') {
      if (typeof value !== 'string') throw new ApiError(422, 'Some fields are invalid.')
    }
  }
  for (const [key, value] of Object.entries(body)) {
    store[key] = Array.isArray(value) ? [...value] : value
  }
  return settingsOut()
}

export const coreRoutes: DemoRoute[] = [
  route('GET', '/dashboard/summary', () => summary()),
  route('GET', '/jobs', ({ query }) => listJobs(query)),
  route('POST', '/jobs/:id/open', ({ params }) => {
    const job = findJob(params.id)
    job.opened_at = nowIso()
    return job
  }),
  route('POST', '/jobs/:id/dismiss', ({ params }) => {
    const job = findJob(params.id)
    job.dismissed_at = nowIso()
    return job
  }),
  route('POST', '/jobs/:id/restore', ({ params }) => {
    const job = findJob(params.id)
    job.dismissed_at = null
    return job
  }),
  route('GET', '/hunts', ({ query }) => listHunts(query)),
  route('POST', '/hunts', () => createHunt()),
  route('GET', '/sources', () => listSources()),
  route('POST', '/sources/test', ({ body }) => testSourceFeed(body)),
  route('POST', '/sources', ({ body }) => createSource(body)),
  route('PATCH', '/sources/:id', ({ params, body }) => patchSource(params.id, body)),
  route('POST', '/score/run', ({ query }) => runScore(query)),
  route('GET', '/profile', () => demoState.profile),
  route('PUT', '/profile', ({ body }) => updateProfile(body)),
  route('POST', '/profile/resume/draft', async () => {
    await delay(650)
    return structuredClone(resumeDraftSample)
  }),
  route('GET', '/settings', () => settingsOut()),
  route('PATCH', '/settings', ({ body }) => updateSettings(body)),
  route('GET', '/system/status', () => demoState.systemStatus),
]

export async function handleDemoRequest<T>(
  method: string,
  path: string,
  options: DemoOptions = {},
): Promise<T> {
  const [pathname, search = ''] = path.split('?', 2)
  const query: Record<string, string> = {}
  for (const [key, value] of new URLSearchParams(search)) {
    query[key] = value
  }
  if (options.query) {
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== null && value !== undefined && value !== '') {
        query[key] = String(value)
      }
    }
  }

  await delay(250)

  for (const entry of [...coreRoutes, ...workRoutes]) {
    if (entry.method !== method) continue
    const match = entry.pattern.exec(pathname)
    if (match === null) continue
    const params: Record<string, string> = {}
    for (const [key, value] of Object.entries(match.groups ?? {})) {
      params[key] = decodeURIComponent(value)
    }
    const result = await entry.run({
      query,
      params,
      body: options.body,
      raw: options.raw,
    })
    return structuredClone(result) as T
  }

  throw new ApiError(404, 'Not found.')
}
