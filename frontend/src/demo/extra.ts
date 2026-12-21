import type { ApplicationDetail } from '../lib/applications'
import type { FollowUpDetail } from '../lib/followUps'
import type { EmailOut } from '../lib/emails'
import { sampleApplications } from '../data/applicationsSample'
import { sampleEmails } from '../data/emailsSample'

export const extraEmails: EmailOut[] = [
  {
    id: 122,
    kind: 'application',
    status: 'processed',
    class: 'confirmation',
    received_at: '2026-11-21T03:05:00Z',
    sender: 'careers@willow.example.com',
    subject: 'Application received for Frontend Developer',
    snippet: 'Thanks for applying. Our team will review your profile and reply within a few days.',
    match_reason: 'allowed_sender',
    application: null,
    jobs: [],
  },
  {
    id: 123,
    kind: 'application',
    status: 'processed',
    class: 'info_request',
    received_at: '2026-11-22T05:20:00Z',
    sender: 'talent@fern.example.com',
    subject: 'Question about your availability',
    snippet: 'Could you confirm your earliest start date and the time zone you prefer to work in?',
    match_reason: 'company',
    application: null,
    jobs: [],
  },
  {
    id: 124,
    kind: 'application',
    status: 'unprocessed',
    class: null,
    received_at: '2026-11-24T01:40:00Z',
    sender: 'jobs@harbor.example.com',
    subject: 'Next steps for your application',
    snippet: 'We would like to share the next steps for the role you applied to.',
    match_reason: 'allowed_sender',
    application: null,
    jobs: [],
  },
  {
    id: 125,
    kind: 'application',
    status: 'processed',
    class: 'assessment',
    received_at: '2026-11-25T08:10:00Z',
    sender: 'recruiting@meadow.example.com',
    subject: 'Take-home task instructions',
    snippet: 'Please complete the short task within five days. The details are in the portal.',
    match_reason: 'keyword',
    application: null,
    jobs: [],
  },
]

export const extraArchivedIds: number[] = [122, 123, 124, 125]

export const extraApplication: ApplicationDetail = {
  id: 419,
  job_id: 130,
  status: 'interview',
  applied_at: '2026-11-21T03:00:00Z',
  notes: 'Recruiter scheduled a first call.',
  job: {
    id: 130,
    title: 'Frontend Developer',
    company: 'Willow Peak',
    url: 'https://weworkremotely.example.com/jobs/frontend-developer-willow-peak',
    source: 'weworkremotely',
  },
  events: [
    {
      id: 5019,
      from_status: null,
      to_status: 'applied',
      changed_at: '2026-11-21T03:00:00Z',
      source: 'manual',
      email_id: null,
    },
    {
      id: 5020,
      from_status: 'applied',
      to_status: 'under_review',
      changed_at: '2026-11-23T04:00:00Z',
      source: 'manual',
      email_id: null,
    },
    {
      id: 5021,
      from_status: 'under_review',
      to_status: 'interview',
      changed_at: '2026-11-26T06:30:00Z',
      source: 'email',
      email_id: 113,
    },
  ],
}

export const extraFollowUp: FollowUpDetail = {
  id: 35,
  application_id: 414,
  title: 'Send a follow-up note',
  due_date: '2026-11-20',
  status: 'pending',
  completed_at: null,
  created_at: '2026-11-18T02:00:00Z',
  is_overdue: true,
  application: {
    application_id: 414,
    application_status: 'under_review',
    job_title: 'UI Developer',
    job_company: null,
  },
}

const appIds = new Set([...sampleApplications.map((app) => app.id), extraApplication.id])
for (const email of sampleEmails) {
  if (email.id === 113) {
    email.application = {
      id: extraApplication.id,
      status: extraApplication.status,
      job_title: extraApplication.job.title,
      company: extraApplication.job.company,
    }
  } else if (email.application !== null && !appIds.has(email.application.id)) {
    email.application = null
  }
}
