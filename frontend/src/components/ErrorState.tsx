import { CircleAlert } from 'lucide-react'

type ErrorStateProps = {
  message: string
  onRetry: () => void
}

export default function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center px-4 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-err-soft text-err-ink">
        <CircleAlert size={20} aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm text-ink">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="btn-primary mt-4"
      >
        Retry
      </button>
    </div>
  )
}
