import type { ReactNode } from 'react'
import { Activity, Clock, Cpu, Database, Mail, RefreshCw, ShieldCheck, User, Workflow } from 'lucide-react'
import StatusBadge from './StatusBadge'
import ErrorState from './ErrorState'
import SkeletonBlock from './SkeletonBlock'
import { formatDateTime } from '../lib/time'
import type { Tone } from '../lib/hunt'
import type { SystemStatus } from '../lib/settings'

type SystemStatusCardProps = {
  status: SystemStatus | null
  error: string | null
  refreshing: boolean
  onRefresh: () => void
}

type StatusRow = {
  key: string
  icon: ReactNode
  label: string
  detail: string
  tone: Tone
  badge: string
}

function buildRows(status: SystemStatus): StatusRow[] {
  const n8nBadge: Record<SystemStatus['n8n']['status'], { tone: Tone; badge: string }> = {
    ok: { tone: 'ok', badge: 'Reachable' },
    error: { tone: 'err', badge: 'Error' },
    not_configured: { tone: 'idle', badge: 'Not configured' },
  }
  const syncStatus = status.email_sync.last_run_status
  const syncBadge: { tone: Tone; badge: string } =
    syncStatus === 'done'
      ? { tone: 'ok', badge: 'Done' }
      : syncStatus === 'running'
        ? { tone: 'info', badge: 'Running' }
        : syncStatus === 'error'
          ? { tone: 'err', badge: 'Failed' }
          : { tone: 'idle', badge: 'No runs yet' }
  return [
    {
      key: 'overall',
      icon: <Activity size={14} aria-hidden="true" />,
      label: status.status === 'ok' ? 'All checks passed' : 'Some checks need attention',
      detail: `Checked ${formatDateTime(status.checked_at)}`,
      tone: status.status === 'ok' ? 'ok' : 'warn',
      badge: status.status === 'ok' ? 'Healthy' : 'Degraded',
    },
    {
      key: 'database',
      icon: <Database size={14} aria-hidden="true" />,
      label: 'Database',
      detail: status.database.schema_version ? `Schema ${status.database.schema_version}` : 'Schema unknown',
      tone: status.database.status === 'ok' ? 'ok' : 'err',
      badge: status.database.status === 'ok' ? 'Connected' : 'Error',
    },
    {
      key: 'groq',
      icon: <Cpu size={14} aria-hidden="true" />,
      label: 'Groq',
      detail: status.groq.mock_mode ? 'Mock mode on' : 'Live calls',
      tone: status.groq.api_key_configured ? 'ok' : 'err',
      badge: status.groq.api_key_configured ? 'Key set' : 'No key',
    },
    {
      key: 'n8n',
      icon: <Workflow size={14} aria-hidden="true" />,
      label: 'Email importer (n8n)',
      detail: status.n8n.http_status !== null ? `HTTP ${status.n8n.http_status}` : 'No response code',
      ...n8nBadge[status.n8n.status],
    },
    {
      key: 'email-sync',
      icon: <Mail size={14} aria-hidden="true" />,
      label: 'Email sync',
      detail: status.email_sync.last_successful_run_at
        ? `Last success ${formatDateTime(status.email_sync.last_successful_run_at)}`
        : 'No successful sync yet',
      ...syncBadge,
    },
    {
      key: 'profile',
      icon: <User size={14} aria-hidden="true" />,
      label: 'Profile',
      detail: 'Text used for job scoring',
      tone: status.profile.is_set ? 'ok' : 'warn',
      badge: status.profile.is_set ? 'Set' : 'Not set',
    },
    {
      key: 'scheduler',
      icon: <Clock size={14} aria-hidden="true" />,
      label: 'Scheduler',
      detail: status.scheduler.followup_reminders_enabled ? 'Follow-up reminders on' : 'Follow-up reminders off',
      tone: status.scheduler.enabled ? 'ok' : 'idle',
      badge: status.scheduler.enabled ? 'On' : 'Off',
    },
  ]
}

export default function SystemStatusCard({ status, error, refreshing, onRefresh }: SystemStatusCardProps) {
  return (
    <section
      aria-labelledby="system-status-heading"
      className="rounded-card border border-line bg-surface px-5 pb-2 pt-4 shadow-[0_1px_3px_rgb(15_23_42/0.08),0_1px_2px_rgb(15_23_42/0.04)]"
    >
      <div className="flex items-center gap-2.5 border-b border-line pb-3.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-ink">
          <ShieldCheck size={15} aria-hidden="true" />
        </span>
        <h2 id="system-status-heading" className="flex-1 text-[15px] font-medium tracking-tight text-ink">
          System status
        </h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-normal text-ink-muted transition-colors duration-150 enabled:hover:bg-sunken enabled:hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw size={14} aria-hidden="true" className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Checking...' : 'Refresh'}
        </button>
      </div>
      {error !== null ? (
        <ErrorState message={error} onRetry={onRefresh} />
      ) : status === null ? (
        <ul aria-hidden="true" className="divide-y divide-line">
          {[0, 1, 2, 3, 4, 5, 6].map((item) => (
            <li key={item} className="flex items-center gap-3 py-2.5">
              <SkeletonBlock className="h-7 w-7" />
              <div className="flex-1 space-y-1.5">
                <SkeletonBlock className="h-3 w-32" />
                <SkeletonBlock className="h-3 w-24" />
              </div>
              <SkeletonBlock className="h-5 w-16" />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y divide-line">
          {buildRows(status).map((row) => (
            <li key={row.key} className="flex items-center gap-3 py-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sunken text-ink-muted">
                {row.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] text-ink">{row.label}</p>
                <p className="text-xs text-ink-subtle">{row.detail}</p>
              </div>
              <StatusBadge tone={row.tone}>{row.badge}</StatusBadge>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
