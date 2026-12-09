import type { ReactNode } from 'react'
import { Activity, Clock, Cpu, Database, Mail, RefreshCw, User, Workflow } from 'lucide-react'
import StatusBadge from './StatusBadge'
import SettingsBlock from './SettingsBlock'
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
  const refreshButton = (
    <button
      type="button"
      onClick={onRefresh}
      disabled={refreshing}
      className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-surface-solid px-3 text-sm font-medium text-ink shadow-control transition-colors duration-150 enabled:hover:bg-sunken enabled:motion-safe:hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
    >
      <RefreshCw size={14} aria-hidden="true" className={refreshing ? 'animate-spin' : ''} />
      {refreshing ? 'Checking...' : 'Refresh'}
    </button>
  )
  return (
    <SettingsBlock
      id="system-status"
      title="System status"
      description="Live checks of the database, the AI key, the email importer and the scheduler."
      aside={refreshButton}
    >
      {error !== null ? (
        <ErrorState message={error} onRetry={onRefresh} />
      ) : status === null ? (
        <ul aria-hidden="true" className="divide-y divide-line px-5">
          {[0, 1, 2, 3, 4, 5, 6].map((item) => (
            <li key={item} className="flex items-center gap-3 py-3">
              <SkeletonBlock className="h-4 w-4" />
              <div className="flex-1 space-y-1.5">
                <SkeletonBlock className="h-3.5 w-32" />
                <SkeletonBlock className="h-3 w-24" />
              </div>
              <SkeletonBlock className="h-5 w-16" />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y divide-line px-5">
          {buildRows(status).map((row) => (
            <li key={row.key} className="flex items-center gap-3 py-3">
              <span className="shrink-0 text-ink-muted">{row.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{row.label}</p>
                <p className="text-[13px] text-ink-subtle">{row.detail}</p>
              </div>
              <StatusBadge tone={row.tone}>{row.badge}</StatusBadge>
            </li>
          ))}
        </ul>
      )}
    </SettingsBlock>
  )
}
