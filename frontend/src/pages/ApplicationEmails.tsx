import { useState } from 'react'
import { CircleAlert, Clock, RefreshCw, Sparkles, Unlink } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import EmailList from '../components/EmailList'
import EmailDetailPanel from '../components/EmailDetailPanel'
import AllowedSendersCard from '../components/AllowedSendersCard'
import EmailsFilterBar from '../components/EmailsFilterBar'
import type { ChoiceOption } from '../components/ChoiceMenu'
import { sampleAllowedSenders, sampleEmailCounts, sampleEmails } from '../data/emailsSample'
import { sampleApplications } from '../data/applicationsSample'
import type { AllowedSender, EmailFilters, EmailKind, EmailOut } from '../lib/emails'
import { emptyEmailFilters } from '../lib/emails'

const outlineButton =
  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-control bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-150 enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const primaryButton =
  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl bg-accent-600 px-4 text-sm font-semibold text-white shadow-card transition-colors duration-150 enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50'

const applicationOptions: ChoiceOption[] = sampleApplications.map((application) => ({
  value: String(application.id),
  label: `${application.job.title} · ${application.job.company ?? 'Company not listed'}`,
}))

function matches(email: EmailOut, filters: EmailFilters): boolean {
  if (filters.kind !== '' && email.kind !== filters.kind) return false
  if (filters.status !== '' && email.status !== filters.status) return false
  if (filters.emailClass !== '' && email.class !== filters.emailClass) return false
  if (filters.linked === 'yes' && email.application === null) return false
  if (filters.linked === 'no' && email.application !== null) return false
  return true
}

export default function ApplicationEmails() {
  const [emails, setEmails] = useState<EmailOut[]>(sampleEmails)
  const [senders, setSenders] = useState<AllowedSender[]>(sampleAllowedSenders)
  const [filters, setFilters] = useState<EmailFilters>(emptyEmailFilters)
  const [selectedId, setSelectedId] = useState<number | null>(sampleEmails[0]?.id ?? null)

  const visible = emails.filter((email) => matches(email, filters))
  const selected = emails.find((email) => email.id === selectedId) ?? null
  const filtersActive =
    filters.kind !== '' || filters.status !== '' || filters.emailClass !== '' || filters.linked !== ''

  function handleLink(applicationId: number | null) {
    if (selected === null) return
    const target =
      applicationId === null
        ? null
        : (sampleApplications.find((application) => application.id === applicationId) ?? null)
    setEmails((current) =>
      current.map((email) =>
        email.id !== selected.id
          ? email
          : {
              ...email,
              application:
                target === null
                  ? null
                  : {
                      id: target.id,
                      status: target.status,
                      job_title: target.job.title,
                      company: target.job.company,
                    },
            },
      ),
    )
  }

  function handleToggle(id: number, enabled: boolean) {
    setSenders((current) => current.map((item) => (item.id === id ? { ...item, enabled } : item)))
  }

  function handleAdd(sender: string, kind: EmailKind): Promise<boolean> {
    setSenders((current) => [
      ...current,
      { id: Math.max(0, ...current.map((item) => item.id)) + 1, sender, kind, enabled: true },
    ])
    return Promise.resolve(true)
  }

  return (
    <div>
      <PageHeader
        eyebrow="READ-ONLY GMAIL"
        title="Application Emails"
        description="Emails from your allowed senders. Only the sender, subject and a short snippet are sent to the AI."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={outlineButton}>
              <Sparkles size={16} aria-hidden="true" />
              Process Emails
            </button>
            <button type="button" className={primaryButton}>
              <RefreshCw size={16} aria-hidden="true" />
              Sync Gmail
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Unprocessed" value={sampleEmailCounts.unprocessed} icon={Clock} tone="warn" />
        <StatCard label="Errors" value={sampleEmailCounts.errors} icon={CircleAlert} tone="err" />
        <StatCard label="Unlinked application emails" value={sampleEmailCounts.unlinked} icon={Unlink} tone="accent" />
      </div>

      <div className="mt-6">
        <EmailsFilterBar
          filters={filters}
          disabled={false}
          onChange={setFilters}
          onClear={() => setFilters(emptyEmailFilters)}
        />
      </div>

      <div className="mt-6 grid items-start gap-6 min-[1050px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <EmailList
          items={visible}
          offset={0}
          total={visible.length}
          selectedId={selectedId}
          disabled={false}
          refreshing={false}
          filtersActive={filtersActive}
          onSelect={setSelectedId}
          onPrevious={() => undefined}
          onNext={() => undefined}
          onClearFilters={() => setFilters(emptyEmailFilters)}
        />
        <div className="space-y-6">
          <EmailDetailPanel
            email={selected}
            applicationOptions={applicationOptions}
            busy={false}
            disabled={false}
            error={null}
            onLink={handleLink}
          />
          <AllowedSendersCard
            senders={senders}
            busyId={null}
            adding={false}
            disabled={false}
            error={null}
            onToggle={handleToggle}
            onAdd={handleAdd}
          />
        </div>
      </div>
    </div>
  )
}
