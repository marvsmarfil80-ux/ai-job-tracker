import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

type WelcomeDialogProps = {
  demo: boolean
  onClose: () => void
}

function Term({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-ink">{children}</strong>
}

const steps: { id: string; content: ReactNode }[] = [
  {
    id: 'profile',
    content: (
      <>
        Add your skills in <Term>My Profile</Term>.
      </>
    ),
  },
  {
    id: 'hunt',
    content: (
      <>
        In <Term>Job Hunter</Term>, run a hunt, then score the new jobs.
      </>
    ),
  },
  {
    id: 'review',
    content: (
      <>
        Review them in <Term>Jobs to Apply</Term> and apply on the company's site.
      </>
    ),
  },
  {
    id: 'mark',
    content: (
      <>
        Mark the job <Term>I applied</Term>.
      </>
    ),
  },
  {
    id: 'track',
    content: (
      <>
        Track it in <Term>Applications</Term> and <Term>Follow-ups</Term>.
      </>
    ),
  },
]

export default function WelcomeDialog({ demo, onClose }: WelcomeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    primaryRef.current?.focus()
    return () => dialog.close()
  }, [])

  function close() {
    dialogRef.current?.close()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="welcome-title"
      onClose={(event) => {
        if (!event.currentTarget.open) onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-[20px] bg-surface p-0 text-ink shadow-card backdrop:bg-[rgb(0_0_0/0.55)]"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="welcome-title" className="pt-1.5 font-display text-xl font-semibold text-ink">
            What is AI Job Tracker?
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-btn-fill text-ink transition-colors duration-150 hover:bg-btn-fill-hover"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 text-sm text-ink-muted">
          A personal tool that finds remote jobs, scores them against your profile, and tracks your
          applications. It never applies for you.
        </p>
        <h3 className="mt-5 text-sm font-semibold text-ink">How to use it</h3>
        <ol className="mt-3 space-y-3">
          {steps.map((step, index) => (
            <li key={step.id} className="flex items-start gap-3 text-sm text-ink-muted">
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-btn-fill text-xs font-semibold text-ink"
              >
                {index + 1}
              </span>
              <span className="pt-1">{step.content}</span>
            </li>
          ))}
        </ol>
        {demo && (
          <p className="mt-5 text-sm text-ink-muted">
            This demo uses made-up data. Changes reset when you reload.
          </p>
        )}
        <button ref={primaryRef} type="button" onClick={close} className="btn-primary mt-5 w-full">
          {demo ? 'Explore the demo' : 'Got it'}
        </button>
      </div>
    </dialog>
  )
}
