import { CalendarCheck2, CalendarClock, CalendarX2 } from 'lucide-react'
import type { FollowUpCounts } from '../lib/followUps'
import SummaryStrip, { type SummaryItem } from './SummaryStrip'

type FollowUpsSummaryProps = {
  counts: FollowUpCounts | null
}

export default function FollowUpsSummary({ counts }: FollowUpsSummaryProps) {
  const overdue = counts?.overdue ?? null
  const items: SummaryItem[] = [
    { key: 'open', label: 'Open', value: counts?.open ?? null, caption: 'Still pending', icon: CalendarClock, tone: 'info' },
    {
      key: 'overdue',
      label: 'Overdue',
      value: overdue,
      caption: 'Due date passed',
      icon: CalendarX2,
      tone: 'warn',
      attention: overdue !== null && overdue > 0,
    },
    { key: 'completed', label: 'Completed', value: counts?.completed ?? null, caption: 'Marked done', icon: CalendarCheck2, tone: 'ok' },
  ]
  return (
    <div className="mb-6">
      <SummaryStrip ariaLabel="Follow-up summary" items={items} />
    </div>
  )
}
