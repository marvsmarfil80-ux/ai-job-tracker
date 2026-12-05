import SettingsBlock from './SettingsBlock'
import type { ProfileRedactions } from '../types'

type GroqViewPanelProps = {
  view: string
  redactions: ProfileRedactions
  warnings: string[]
}

const chipClass = 'rounded-lg bg-sunken px-3 py-1.5 text-[13px] text-ink-muted'

export default function GroqViewPanel({ view, redactions, warnings }: GroqViewPanelProps) {
  return (
    <SettingsBlock
      id="groq-view"
      title="What Groq sees"
      description="Only this sanitized text is sent to Groq."
    >
      <div className="space-y-4 p-5">
        <div className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-sunken p-3 text-sm leading-relaxed text-ink">
          {view}
        </div>
        <ul className="flex flex-wrap gap-2">
          <li className={chipClass}>
            Emails removed: <span className="font-medium text-ink">{redactions.emails}</span>
          </li>
          <li className={chipClass}>
            Phones removed: <span className="font-medium text-ink">{redactions.phones}</span>
          </li>
          <li className={chipClass}>
            Lines removed: <span className="font-medium text-ink">{redactions.lines}</span>
          </li>
        </ul>
        {warnings.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        )}
      </div>
    </SettingsBlock>
  )
}
