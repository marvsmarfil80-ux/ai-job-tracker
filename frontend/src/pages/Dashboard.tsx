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

const dateFormat: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
}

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

  const today = new Date().toLocaleDateString('en-US', dateFormat)

  const header = (
    <>
      <p className="mb-1 text-sm text-ink-muted">{today}</p>
      <PageHeader
        title="Dashboard"
        description="A summary of your applications, follow-ups and discovered jobs."
      />
    </>
  )

  if (status === 'loading') {
    return (
      <div aria-busy="true">
        {header}

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="min-w-0 rounded-card bg-surface p-5 shadow-card sm:p-6 lg:col-span-2">
            <SkeletonBlock className="h-4 w-36" />
            <SkeletonBlock className="mt-4 h-14 w-24" />
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5">
              <SkeletonBlock className="h-12 w-full" />
              <SkeletonBlock className="h-12 w-full" />
            </div>
          </div>
          <div className="min-w-0 rounded-card bg-surface p-5 shadow-card sm:p-6">
            <SkeletonBlock className="h-10 w-10" />
            <SkeletonBlock className="mt-4 h-4 w-32" />
            <SkeletonBlock className="mt-4 h-12 w-20" />
          </div>
        </div>

        <div className="mt-4 rounded-card bg-surface p-5 shadow-card sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="text-xl text-ink">AI Recommended Jobs</h2>
                <SkeletonBlock className="h-4 w-14" />
              </div>
              <p className="mt-1 text-sm text-ink-muted">Top matches waiting for your decision.</p>
            </div>
            <SkeletonBlock className="h-10 w-24 shrink-0" />
          </div>

          <div className="mt-2 divide-y divide-line">
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="flex items-start gap-4 py-3">
                <SkeletonBlock className="h-10 w-10 shrink-0" />
                <div className="min-w-0 flex-1">
                  <SkeletonBlock className="h-6 w-full max-w-64" />
                  <SkeletonBlock className="mt-1 h-5 w-full max-w-48" />
                  <SkeletonBlock className="mt-2 h-10 w-full" />
                </div>
                <SkeletonBlock className="h-8 w-12" />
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
        <div className="rounded-card bg-surface shadow-card">
          <ErrorState
            message={errorText || 'Could not load the dashboard.'}
            onRetry={handleRetry}
          />
        </div>
      </div>
    )
  }

  const heroStats: { label: string; value: number; icon: typeof FileText }[] = [
    { label: 'Interviews', value: summary.interviews, icon: CalendarCheck },
    { label: 'Pending Follow-ups', value: summary.pending_follow_ups, icon: Clock },
  ]

  return (
    <div className="lg:flex lg:flex-1 lg:flex-col">
      {header}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 rounded-card bg-hero p-5 text-hero-ink sm:p-6 lg:col-span-2 lg:flex lg:items-center lg:justify-between lg:gap-8">
          <dl>
            <dt className="flex items-center gap-2 text-sm text-hero-muted">
              <FileText size={16} aria-hidden="true" />
              Total Applications
            </dt>
            <dd
              className={`mt-2 font-display text-5xl tabular-nums ${
                summary.total_applications === 0 ? 'text-hero-muted' : 'text-hero-ink'
              }`}
            >
              {summary.total_applications}
            </dd>
          </dl>
          <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-hero-muted/30 pt-4 lg:mt-0 lg:min-w-80 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            {heroStats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="min-w-0">
                <dt className="flex items-center gap-2 text-sm text-hero-muted">
                  <Icon size={16} aria-hidden="true" className="shrink-0" />
                  <span className="min-w-0 wrap-break-word">{label}</span>
                </dt>
                <dd
                  className={`mt-1 font-display text-2xl tabular-nums ${
                    value === 0 ? 'text-hero-muted' : 'text-hero-ink'
                  }`}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="min-w-0 rounded-card bg-surface p-5 shadow-card sm:p-6">
          <dl>
            <dt className="flex items-center gap-3 text-sm text-ink-muted">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sunken text-ink"
              >
                <Search size={18} />
              </span>
              Jobs Discovered
            </dt>
            <dd
              className={`mt-2 font-display text-4xl tabular-nums ${
                summary.jobs_discovered === 0 ? 'text-ink-subtle' : 'text-ink'
              }`}
            >
              {summary.jobs_discovered}
            </dd>
          </dl>
        </div>
      </div>

      <div className="mt-4 rounded-card bg-surface p-5 shadow-card sm:p-6 lg:flex lg:flex-1 lg:flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-xl text-ink">AI Recommended Jobs</h2>
              <span className="text-sm text-ink-muted">{summary.recommended_jobs} total</span>
            </div>
            <p className="mt-1 text-sm text-ink-muted">Top matches waiting for your decision.</p>
          </div>
          <Link to="/jobs" className="btn-secondary shrink-0">
            View all
          </Link>
        </div>

        {jobs.total === 0 ? (
          <div className="lg:flex lg:flex-1 lg:items-center lg:justify-center">
            <EmptyState
              title="No recommended jobs yet"
              hint="Score new jobs from Job Hunter to see recommendations here."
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
