import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { Gauge } from 'lucide-react'

type ScoreNewJobsCardProps = {
  running: boolean
  onScore: (limit: number) => void
}

function clampLimit(value: string): number {
  if (value.trim() === '') return 5
  const parsed = Number(value)
  if (Number.isNaN(parsed)) return 5
  return Math.min(20, Math.max(1, Math.trunc(parsed)))
}

export default function ScoreNewJobsCard({ running, onScore }: ScoreNewJobsCardProps) {
  const [count, setCount] = useState('5')

  function handleCountChange(event: ChangeEvent<HTMLInputElement>) {
    setCount(event.target.value)
  }

  function handleCountBlur() {
    setCount(String(clampLimit(count)))
  }

  function handleScore() {
    const limit = clampLimit(count)
    setCount(String(limit))
    onScore(limit)
  }

  return (
    <div className="inline-flex h-10 items-center gap-2">
      <button
        type="button"
        onClick={handleScore}
        disabled={running}
        title="Uses AI (Groq). Counts toward the daily limit."
        className="btn-primary inline-flex items-center gap-1.5"
      >
        <Gauge size={16} aria-hidden="true" />
        {running ? 'Scoring...' : 'Score New Jobs'}
      </button>
      <input
        id="score-count"
        type="number"
        min={1}
        max={20}
        value={count}
        onChange={handleCountChange}
        onBlur={handleCountBlur}
        aria-label="Jobs to score"
        title="Jobs to score (1-20)"
        className="h-10 w-14 rounded-full border border-control bg-sunken px-2 text-center text-sm tabular-nums text-ink focus-visible:border-focus"
      />
    </div>
  )
}
