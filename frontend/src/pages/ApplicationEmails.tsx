import { useState } from 'react'
import { CircleAlert, Clock, RefreshCw, Sparkles, Unlink } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import StatCard from '../components/StatCard'
import EmailList from '../components/EmailList'
import { sampleEmailCounts, sampleEmails } from '../data/emailsSample'

const outlineButton =
  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-control bg-surface px-4 text-sm font-semibold text-ink transition-colors duration-150 enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const primaryButton =
  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl bg-accent-600 px-4 text-sm font-semibold text-white shadow-card transition-colors duration-150 enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50'

export default function ApplicationEmails() {
  const [selectedId, setSelectedId] = useState<number | null>(sampleEmails[0]?.id ?? null)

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
        <EmailList
          items={sampleEmails}
          offset={0}
          total={sampleEmails.length}
          selectedId={selectedId}
          disabled={false}
          refreshing={false}
          filtersActive={false}
          onSelect={setSelectedId}
          onPrevious={() => undefined}
          onNext={() => undefined}
          onClearFilters={() => undefined}
        />
      </div>
    </div>
  )
}
