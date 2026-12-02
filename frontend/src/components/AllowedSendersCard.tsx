import { useState } from 'react'
import type { FormEvent } from 'react'
import { Plus } from 'lucide-react'
import StatusBadge from './StatusBadge'
import EmptyState from './EmptyState'
import type { AllowedSender, EmailKind } from '../lib/emails'
import { emailKindLabel, emailKindTone, kindOptions } from '../lib/emails'

type AllowedSendersCardProps = {
  senders: AllowedSender[]
  busyId: number | null
  adding: boolean
  disabled: boolean
  error: string | null
  onToggle: (id: number, enabled: boolean) => void
  onAdd: (sender: string, kind: EmailKind) => Promise<boolean>
}

const outlineButton =
  'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-control bg-surface px-3 text-sm font-medium text-ink enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const primaryButton =
  'inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-accent-600 px-3 text-sm font-medium text-white enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50'

export default function AllowedSendersCard({
  senders,
  busyId,
  adding,
  disabled,
  error,
  onToggle,
  onAdd,
}: AllowedSendersCardProps) {
  const [formOpen, setFormOpen] = useState(false)
  const [sender, setSender] = useState('')
  const [kind, setKind] = useState<EmailKind>('application')
  const [formError, setFormError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleaned = sender.trim().toLowerCase()
    if (cleaned === '' || !cleaned.includes('@') || /\s/.test(cleaned)) {
      setFormError('Enter one email address.')
      return
    }
    setFormError(null)
    const ok = await onAdd(cleaned, kind)
    if (ok) {
      setSender('')
      setKind('application')
      setFormOpen(false)
    }
  }

  function handleCancel() {
    setSender('')
    setKind('application')
    setFormError(null)
    setFormOpen(false)
  }

  return (
    <section
      aria-labelledby="allowed-senders-heading"
      className="rounded-card border border-line bg-surface p-6 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="allowed-senders-heading" className="text-lg font-bold tracking-tight text-ink">
            Allowed senders
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Exact email addresses only. Emails from enabled senders are always imported. Other emails are imported only when the email filter in Settings is on.
          </p>
        </div>
        {!formOpen && (
          <button type="button" onClick={() => setFormOpen(true)} disabled={disabled} className={outlineButton}>
            <Plus size={14} aria-hidden="true" />
            Add sender
          </button>
        )}
      </div>

      {formOpen && (
        <form noValidate onSubmit={handleSubmit} className="mt-4 rounded-lg bg-sunken p-4">
          <label htmlFor="allowed-sender-email" className="text-sm font-medium text-ink">
            Sender email
          </label>
          <input
            id="allowed-sender-email"
            type="email"
            value={sender}
            onChange={(event) => setSender(event.target.value)}
            maxLength={200}
            autoComplete="off"
            placeholder="name@company.com"
            disabled={adding}
            className="mt-1.5 h-10 w-full rounded-lg border border-control bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-focus disabled:opacity-50"
          />
          <p className="mt-3 text-sm font-medium text-ink">Kind</p>
          <div
            role="group"
            aria-label="Sender kind"
            className="mt-1.5 inline-flex rounded-lg border border-control bg-surface p-1"
          >
            {kindOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={kind === option.value}
                onClick={() => setKind(option.value)}
                disabled={adding}
                className={`h-8 rounded-md px-3 text-sm font-medium transition-colors duration-150 ${
                  kind === option.value ? 'bg-accent-600 text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {formError && (
            <p role="alert" className="mt-3 text-sm text-err-ink">
              {formError}
            </p>
          )}
          <div className="mt-4 flex items-center gap-2">
            <button type="submit" disabled={adding} className={primaryButton}>
              {adding ? 'Adding...' : 'Add sender'}
            </button>
            <button type="button" onClick={handleCancel} disabled={adding} className={outlineButton}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {senders.length === 0 ? (
        <EmptyState
          title="No allowed senders yet."
          hint="Add the exact address an employer or job alert sends from."
        />
      ) : (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {senders.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="break-all text-sm font-semibold text-ink">{item.sender}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <StatusBadge tone={emailKindTone(item.kind)}>{emailKindLabel(item.kind)}</StatusBadge>
                  <StatusBadge tone={item.enabled ? 'ok' : 'idle'}>
                    {item.enabled ? 'Enabled' : 'Disabled'}
                  </StatusBadge>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.enabled}
                aria-label={`${item.enabled ? 'Disable' : 'Enable'} ${item.sender}`}
                onClick={() => onToggle(item.id, !item.enabled)}
                disabled={disabled || busyId !== null}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
                  item.enabled ? 'bg-accent-600' : 'bg-control'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-5 w-5 rounded-full bg-white shadow-card transition-transform duration-150 ${
                    item.enabled ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-err-ink">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-ink-muted">Senders cannot be deleted. Turn one off to stop importing from it.</p>
    </section>
  )
}
