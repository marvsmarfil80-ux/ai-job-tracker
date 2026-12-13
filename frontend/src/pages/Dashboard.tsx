import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Clock, FileText, Search } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import RecommendedJobRow from '../components/RecommendedJobRow'
import SkeletonBlock from '../components/SkeletonBlock'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import { api } from '../lib/api'
import { ApiError } from '../types'
import type { DashboardSummary, JobList } from '../types'

type Status = 'loading' | 'ready' | 'error'

const stripClass =
  'grid grid-cols-2 gap-3 sm:gap-4 min-[1050px]:grid-cols-4'

export default function Dashboard() {
  const [status, setStatus] = useState<Status>('loading')
  const [errorText, setErrorText] = useState('')
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [jobs, setJobs] = useState<JobList | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [summaryData, jobsData] = await Promise.all([
          api.get<DashboardSummary>('/dashboard/summary'),
          api.get<JobList>('/jobs', {
            verdict: 'apply',
            dismissed: false,
            has_application: false,
            sort: 'score_desc',
            limit: 5,
          }),
        ])
        if (cancelled) return
        setSummary(summaryData)
        setJobs(jobsData)
        setStatus('ready')
      } catch (error) {
        if (cancelled) return
        setErrorText(
          error instanceof ApiError && typeof error.detail === 'string'
            ? error.detail
            : 'Could not load the dashboard.',
        )
        setStatus('error')
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function handleRetry() {
    setStatus('loading')
    setReloadKey((key) => key + 1)
  }

  const header = (
    <PageHeader
      title="Dashboard"
      description="A summary of your applications, follow-ups and discovered jobs."
    />
  )

  if (status === 'loading') {
    return (
      <div aria-busy="true">
        {header}

        <div className={stripClass}>
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="rounded-card border border-line bg-surface px-4 py-3 shadow-card">
              <SkeletonBlock className="h-4 w-28" />
              <SkeletonBlock className="mt-2 h-8 w-14" />
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-card border border-line bg-surface p-5 shadow-card">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <h2 className="text-lg text-ink">AI Recommended Jobs</h2>
                <SkeletonBlock className="h-4 w-14" />
              </div>
              <p className="mt-1 text-sm text-ink-muted">Top matches waiting for your decision.</p>
            </div>
            <Link
              to="/jobs"
              className="shrink-0 text-sm font-medium text-accent-ink underline-offset-4 hover:underline"
            >
              View all
            </Link>
          </div>

          <div className="mt-2 divide-y divide-line">
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="flex items-start gap-4 py-4">
                <SkeletonBlock className="h-5 w-6 shrink-0" />
                <div className="min-w-0 flex-1">
                  <SkeletonBlock className="h-6 w-full max-w-64" />
                  <SkeletonBlock className="mt-1 h-5 w-full max-w-48" />
                  <SkeletonBlock className="mt-2 h-10 w-full" />
                </div>
                <SkeletonBlock className="h-7 w-10" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (status === 'error' || !summary || !jobs) {
    return (
      <div>
        {header}
        <div className="rounded-card border border-line bg-surface shadow-card">
          <ErrorState
            message={errorText || 'Could not load the dashboard.'}
            onRetry={handleRetry}
          />
        </div>
      </div>
    )
  }

  const stats: { label: string; value: number; icon: typeof FileText; tone: string }[] = [
    { label: 'Total Applications', value: summary.total_applications, icon: FileText, tone: 'bg-accent-soft text-accent-soft-ink' },
    { label: 'Pending Follow-ups', value: summary.pending_follow_ups, icon: Clock, tone: 'bg-warn-soft text-warn-ink' },
    { label: 'Interviews', value: summary.interviews, icon: CalendarCheck, tone: 'bg-info-soft text-info-ink' },
    { label: 'Jobs Discovered', value: summary.jobs_discovered, icon: Search, tone: 'bg-ok-soft text-ok-ink' },
  ]

  return (
    <div className="lg:flex lg:flex-1 lg:flex-col">
      {header}

      <dl className={stripClass}>
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="min-w-0 rounded-card border border-line bg-surface px-4 py-3 shadow-card">
            <dt className="flex items-center gap-2 text-[13px] text-ink-muted">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                <Icon size={16} aria-hidden="true" />
              </span>
              <span className="min-w-0 wrap-break-word">{label}</span>
            </dt>
            <dd
              className={`mt-1 font-display text-2xl tabular-nums ${
                value === 0 ? 'text-ink-subtle' : 'text-ink'
              }`}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 rounded-card border border-line bg-surface p-5 shadow-card lg:flex lg:flex-1 lg:flex-col">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <h2 className="text-lg text-ink">AI Recommended Jobs</h2>
              <span className="text-sm text-ink-muted">{summary.recommended_jobs} total</span>
            </div>
            <p className="mt-1 text-sm text-ink-muted">Top matches waiting for your decision.</p>
          </div>
          <Link
            to="/jobs"
            className="shrink-0 text-sm font-medium text-accent-ink underline-offset-4 hover:underline"
          >
            View all
          </Link>
        </div>

        {jobs.total === 0 ? (
          <div className="lg:flex lg:flex-1 lg:items-center lg:justify-center">
            <EmptyState
              title="No recommended jobs yet"
              hint="Score new jobs from Job Hunter to see recommendations here."
              bareIcon
              iconClassName="text-control-crimson-text"
            />
          </div>
        ) : (
          <div className="mt-2 divide-y divide-line lg:flex-1">
            {jobs.items.map((job, index) => (
              <RecommendedJobRow key={job.id} job={job} rank={index + 1} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
