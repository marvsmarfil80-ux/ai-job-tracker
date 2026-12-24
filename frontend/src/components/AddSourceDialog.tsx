import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { api } from '../lib/api'
import { ApiError } from '../types'

type AddSourceDialogProps = {
  onClose: () => void
  onAdded: () => void
}

type SourcePreview = {
  count: number
  titles: string[]
}

function errorText(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.validation !== null) return error.validation.map((item) => item.msg).join(' ')
    if (error.detail !== '') return error.detail
  }
  return fallback
}

const inputClass =
  'h-10 w-full rounded-lg border border-control bg-sunken px-3 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-150 focus:border-focus disabled:cursor-not-allowed disabled:opacity-50'

export default function AddSourceDialog({ onClose, onAdded }: AddSourceDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const testIdRef = useRef(0)
  const [name, setName] = useState('')
  const [feedUrl, setFeedUrl] = useState('')
  const [preview, setPreview] = useState<SourcePreview | null>(null)
  const [testedUrl, setTestedUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    nameRef.current?.focus()
    return () => dialog.close()
  }, [])

  function close() {
    dialogRef.current?.close()
  }

  function handleUrlChange(value: string) {
    testIdRef.current += 1
    setFeedUrl(value)
    setPreview(null)
    setTestedUrl(null)
    setError(null)
    setTesting(false)
  }

  async function handleTest() {
    if (testing || adding) return
    const url = feedUrl.trim()
    const requestId = testIdRef.current + 1
    testIdRef.current = requestId
    setTesting(true)
    setPreview(null)
    setTestedUrl(null)
    setError(null)

    try {
      const result = await api.post<SourcePreview>('/sources/test', { feed_url: url })
      if (requestId !== testIdRef.current) return
      setPreview(result)
      setTestedUrl(url)
    } catch (err) {
      if (requestId !== testIdRef.current) return
      setError(errorText(err, 'Could not test this feed.'))
    } finally {
      if (requestId === testIdRef.current) setTesting(false)
    }
  }

  async function handleAdd() {
    if (testedUrl === null || testing || adding) return
    setAdding(true)
    setError(null)

    try {
      await api.post<unknown>('/sources', { name: name.trim(), feed_url: testedUrl })
      onAdded()
      close()
    } catch (err) {
      setError(errorText(err, 'Could not add this source.'))
    } finally {
      setAdding(false)
    }
  }

  const busy = testing || adding

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby="add-source-title"
      onClose={(event) => {
        if (!event.currentTarget.open) onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-[20px] bg-surface p-0 text-ink shadow-card backdrop:bg-[rgb(0_0_0/0.55)]"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="add-source-title" className="pt-1.5 font-display text-xl font-semibold text-ink">
            Add source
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
          Not every site can be read. Only public RSS feeds are supported. Check the site's terms
          before adding it.
        </p>
        <p className="mt-2 text-sm text-ink-muted">
          For sites without RSS, use the Save Job Chrome extension.
        </p>

        <div className="mt-5">
          <label htmlFor="add-source-name" className="text-sm font-medium text-ink">
            Name
          </label>
          <input
            ref={nameRef}
            id="add-source-name"
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            value={name}
            disabled={busy}
            onChange={(event) => {
              setName(event.target.value)
              if (error !== null) setError(null)
            }}
            className={`${inputClass} mt-2`}
          />
        </div>

        <div className="mt-4">
          <label htmlFor="add-source-url" className="text-sm font-medium text-ink">
            RSS feed URL
          </label>
          <input
            id="add-source-url"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://example.com/jobs.rss"
            value={feedUrl}
            disabled={busy}
            onChange={(event) => handleUrlChange(event.target.value)}
            className={`${inputClass} mt-2`}
          />
          <p className="mt-2 text-sm text-ink-muted">
            Test feed checks the link and shows the jobs it finds. Nothing is saved until you
            press Add source.
          </p>
          <details className="mt-3 text-sm">
            <summary className="min-h-10 py-2.5 font-medium text-ink">
              How do I find the feed URL?
            </summary>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-ink-muted">
              <li>Look for an RSS or Feed link or icon on the site's jobs page or footer.</li>
              <li>If there is none, try adding /feed or /rss to the end of the jobs page address.</li>
              <li>{'Open the link in your browser. A feed shows code that includes <rss near the top.'}</li>
              <li>The address does not need to end in .xml. Atom feeds are not supported.</li>
              <li>Many sites have no RSS feed.</li>
            </ul>
          </details>
        </div>

        {error !== null && (
          <p role="alert" className="mt-3 text-sm text-err-ink">
            {error}
          </p>
        )}

        {preview !== null && (
          <div role="status" className="mt-3 rounded-lg bg-ok-soft px-3 py-2 text-sm text-ok-ink">
            <p>
              {preview.count} {preview.count === 1 ? 'job' : 'jobs'} found in this feed.
            </p>
            {preview.titles.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {preview.titles.map((title, index) => (
                  <li key={index}>{title}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={close} className="btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleTest()}
            disabled={testing || adding || feedUrl.trim() === ''}
            className="btn-secondary"
          >
            {testing ? 'Testing...' : 'Test feed'}
          </button>
          <button
            type="button"
            onClick={() => void handleAdd()}
            disabled={testedUrl === null || testing || adding}
            className="btn-primary"
          >
            {adding ? 'Adding...' : 'Add source'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
