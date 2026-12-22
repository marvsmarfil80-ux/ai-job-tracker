import type { HuntRun, JobOut, ProfileOut, SourceInfo } from '../types'
import type { SystemStatus, SettingsValues } from '../lib/settings'
import type { ApplicationDetail } from '../lib/applications'
import type { FollowUpDetail } from '../lib/followUps'
import type { NotificationOut } from '../lib/notifications'
import type { AllowedSender, EmailOut } from '../lib/emails'
import { sampleJobs } from '../data/jobsSample'
import { sampleHuntList, sampleSources } from '../data/jobHunterSample'
import { profileSample } from '../data/profileSample'
import { sampleSettings, sampleSystemStatus } from '../data/settingsSample'
import { sampleApplications } from '../data/applicationsSample'
import { sampleFollowUps } from '../data/followUpsSample'
import { sampleNotifications } from '../data/notificationsSample'
import { sampleAllowedSenders, sampleEmails } from '../data/emailsSample'
import { extraApplication, extraEmails, extraFollowUp } from './extra'

export function nowIso(): string {
  return new Date().toISOString()
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

export function nextId(list: { id: number }[]): number {
  return list.reduce((max, item) => (item.id > max ? item.id : max), 0) + 1
}

const extraApplyJobs: JobOut[] = [
  {
    id: 120,
    source: 'weworkremotely',
    title: 'Frontend Developer (React)',
    company: 'Quartz Harbor',
    url: 'https://weworkremotely.example.com/jobs/frontend-developer-quartz-harbor',
    url_normalized: 'https://weworkremotely.example.com/jobs/frontend-developer-quartz-harbor',
    description: 'Build customer dashboards with React and TypeScript in a small remote team.',
    location: 'Remote (Worldwide)',
    work_mode: 'Remote',
    published: '2026-11-19T10:15:00Z',
    priority: 3,
    pipeline_status: 'scored',
    filter_reason: null,
    opened_at: null,
    dismissed_at: null,
    created_at: '2026-11-20T01:10:00Z',
    score: 86,
    verdict: 'apply',
    reason: 'Strong React and TypeScript match with a small remote product team.',
    red_flags: null,
    application_id: null,
  },
  {
    id: 121,
    source: 'remoteok',
    title: 'TypeScript Frontend Engineer',
    company: 'Copper Beacon',
    url: 'https://remoteok.example.com/jobs/typescript-frontend-engineer-copper-beacon',
    url_normalized: 'https://remoteok.example.com/jobs/typescript-frontend-engineer-copper-beacon',
    description: 'Ship user-facing features and shared components for a web platform.',
    location: 'Remote (Asia)',
    work_mode: 'Remote',
    published: '2026-11-18T09:30:00Z',
    priority: 3,
    pipeline_status: 'scored',
    filter_reason: null,
    opened_at: null,
    dismissed_at: null,
    created_at: '2026-11-20T01:10:00Z',
    score: 78,
    verdict: 'apply',
    reason: 'Clear frontend scope that fits the profile and stack.',
    red_flags: null,
    application_id: null,
  },
]

const hiddenNextHuntJobs: JobOut[] = [
  {
    id: 122,
    source: 'weworkremotely',
    title: 'Junior Frontend Developer',
    company: 'Silver Pines',
    url: 'https://weworkremotely.example.com/jobs/junior-frontend-developer-silver-pines',
    url_normalized: 'https://weworkremotely.example.com/jobs/junior-frontend-developer-silver-pines',
    description: 'Maintain web pages and small React components for an internal portal.',
    location: 'Remote (Worldwide)',
    work_mode: 'Remote',
    published: '2026-11-20T02:00:00Z',
    priority: 2,
    pipeline_status: 'new',
    filter_reason: null,
    opened_at: null,
    dismissed_at: null,
    created_at: '2026-11-20T02:00:00Z',
    score: null,
    verdict: null,
    reason: null,
    red_flags: null,
    application_id: null,
  },
  {
    id: 123,
    source: 'remoteok',
    title: 'React Developer (Entry Level)',
    company: 'Amber Lane',
    url: 'https://remoteok.example.com/jobs/react-developer-amber-lane',
    url_normalized: 'https://remoteok.example.com/jobs/react-developer-amber-lane',
    description: 'Assist with feature work on a small SaaS dashboard.',
    location: 'Remote (Asia)',
    work_mode: 'Remote',
    published: '2026-11-20T02:05:00Z',
    priority: 2,
    pipeline_status: 'new',
    filter_reason: null,
    opened_at: null,
    dismissed_at: null,
    created_at: '2026-11-20T02:05:00Z',
    score: null,
    verdict: null,
    reason: null,
    red_flags: null,
    application_id: null,
  },
  {
    id: 124,
    source: 'remotive',
    title: 'Web Developer (JavaScript)',
    company: 'Slate Meadow',
    url: 'https://remotive.example.com/jobs/web-developer-slate-meadow',
    url_normalized: 'https://remotive.example.com/jobs/web-developer-slate-meadow',
    description: 'Build and test small web features with a remote team.',
    location: 'Remote (Worldwide)',
    work_mode: 'Remote',
    published: '2026-11-20T02:10:00Z',
    priority: 2,
    pipeline_status: 'new',
    filter_reason: null,
    opened_at: null,
    dismissed_at: null,
    created_at: '2026-11-20T02:10:00Z',
    score: null,
    verdict: null,
    reason: null,
    red_flags: null,
    application_id: null,
  },
]

function buildJobs(): JobOut[] {
  const appIds = new Set(sampleApplications.map((app) => app.id))
  const base = sampleJobs.map((job) => ({
    ...job,
    red_flags: job.red_flags === null ? null : [...job.red_flags],
    application_id:
      job.application_id !== null && appIds.has(job.application_id) ? job.application_id : null,
  }))
  return [...base, ...structuredClone(extraApplyJobs)]
}

const demoApplications: ApplicationDetail[] = [
  ...structuredClone(sampleApplications),
  structuredClone(extraApplication),
]
for (const app of demoApplications) {
  if (app.id === 416) app.archived_at = '2026-11-27T03:00:00Z'
  if (app.id === 417) app.archived_at = '2026-11-26T09:00:00Z'
}

export const demoState: {
  jobs: JobOut[]
  hiddenNextHunt: JobOut[]
  hunts: HuntRun[]
  sources: SourceInfo[]
  profile: ProfileOut
  settings: SettingsValues
  systemStatus: SystemStatus
  scoreCapUsed: number
  applications: ApplicationDetail[]
  followUps: FollowUpDetail[]
  notifications: NotificationOut[]
  emails: EmailOut[]
  allowedSenders: AllowedSender[]
} = {
  jobs: buildJobs(),
  hiddenNextHunt: structuredClone(hiddenNextHuntJobs),
  hunts: structuredClone(sampleHuntList.items),
  sources: structuredClone(sampleSources),
  profile: structuredClone(profileSample),
  settings: structuredClone(sampleSettings),
  systemStatus: structuredClone(sampleSystemStatus),
  scoreCapUsed: 0,
  applications: demoApplications,
  followUps: [...structuredClone(sampleFollowUps), structuredClone(extraFollowUp)],
  notifications: structuredClone(sampleNotifications),
  emails: [...structuredClone(sampleEmails), ...structuredClone(extraEmails)],
  allowedSenders: structuredClone(sampleAllowedSenders),
}
