import { useEffect, useRef, useState } from 'react'
import { CircleAlert, Clock, RefreshCw, Search, Sparkles, Unlink } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import SkeletonBlock from '../components/SkeletonBlock'
import ErrorState from '../components/ErrorState'
import EmailList, { EmailListSkeleton } from '../components/EmailList'
import EmailDetailPanel, { EmailDetailSkeleton } from '../components/EmailDetailPanel'
import AllowedSendersCard from '../components/AllowedSendersCard'
import SettingsBlock from '../components/SettingsBlock'
import EmailsFilterBar from '../components/EmailsFilterBar'
import { EmailActionConfirm, PreviewResultCard, ProcessResultCard } from '../components/EmailActionsPanel'
import type { ChoiceOption } from '../components/ChoiceMenu'
import { ApiError } from '../types'
import type { ApplicationOut } from '../lib/applications'
import type {
  AllowedSender,
  EmailCounts,
  EmailFilters,
  EmailKind,
  EmailOut,
  EmailPreview,
  EmailProcessResult,
} from '../lib/emails'
import {
  ALLOWED_SENDERS_DESCRIPTION,
  EMAIL_PAGE_SIZE,
  addAllowedSender,
  emptyEmailFilters,
  fetchAllowedSenders,
  fetchEmailCounts,
  fetchEmails,
  fetchLinkableApplications,
  linkEmail,
  processEmails,
  previewEmailSync,
  setAllowedSenderEnabled,
  startEmailSync,
} from '../lib/emails'

const NETWORK_TEXT = 'Could not reach the server. Check that the backend is running, then try again.'
const GONE_TEXT = 'This email no longer exists.'

type Loaded = {
  requestKey: string
  viewKey: string
  items: EmailOut[]
  total: number
}

type LoadError = {
  requestKey: string
  message: string
}

type Notice = {
  message: string
  tone: 'ok' | 'warn' | 'err'
}

type Busy = 'process' | 'sync' | 'preview' | 'link' | 'add' | 'toggle'

function errorText(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return NETWORK_TEXT
    if (error.validation !== null) return error.validation.map((item) => item.msg).join(' ')
    if (typeof error.detail === 'string' && error.detail !== '') return error.detail
  }
  return fallback
}

function toOption(application: ApplicationOut): ChoiceOption {
  return {
    value: String(application.id),
    label: `${application.job.title} · ${application.job.company ?? 'Company not listed'}`,
  }
}

const outlineButton =
  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-control bg-surface px-4 text-sm font-medium text-ink transition-colors duration-150 enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const primaryButton =
  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-accent-600 px-4 text-sm font-medium text-white transition-colors duration-150 enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50'

const cardClass = 'rounded-card border border-line bg-surface shadow-card'

const noticeClasses: Record<Notice['tone'], string> = {
  ok: 'bg-ok-soft text-ok-ink',
  warn: 'bg-warn-soft text-warn-ink',
  err: 'bg-err-soft text-err-ink',
}

export default function ApplicationEmails() {
  const [filters, setFilters] = useState<EmailFilters>(emptyEmailFilters)
  const [offset, setOffset] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loadError, setLoadError] = useState<LoadError | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [counts, setCounts] = useState<EmailCounts | null>(null)
  const [senders, setSenders] = useState<AllowedSender[] | null>(null)
  const [sendersError, setSendersError] = useState<string | null>(null)
  const [sendersReloadKey, setSendersReloadKey] = useState(0)
  const [applicationOptions, setApplicationOptions] = useState<ChoiceOption[]>([])
  const [applicationsError, setApplicationsError] = useState(false)
  const [applicationsReloadKey, setApplicationsReloadKey] = useState(0)
  const [countsError, setCountsError] = useState(false)
  const [busy, setBusy] = useState<Busy | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [confirm, setConfirm] = useState<'process' | 'sync' | null>(null)
  const [processResult, setProcessResult] = useState<EmailProcessResult | null>(null)
  const [preview, setPreview] = useState<EmailPreview | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const busyRef = useRef(false)

  const viewKey = JSON.stringify(filters)
  const requestKey = `${viewKey}|${offset}|${reloadKey}`

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const list = await fetchEmails(filters, offset)
        if (cancelled) return
        if (list.items.length === 0 && offset > 0 && list.total > 0) {
          setOffset(Math.floor((list.total - 1) / EMAIL_PAGE_SIZE) * EMAIL_PAGE_SIZE)
          return
        }
        setLoaded({ requestKey, viewKey, items: list.items, total: list.total })
        setSelectedId((current) =>
          current !== null && list.items.some((item) => item.id === current)
            ? current
            : (list.items[0]?.id ?? null),
        )
      } catch (error) {
        if (cancelled) return
        setLoadError({ requestKey, message: errorText(error, 'Could not load emails.') })
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [filters, offset, requestKey, viewKey])

  useEffect(() => {
    let cancelled = false

    async function loadCounts() {
      try {
        const data = await fetchEmailCounts()
        if (!cancelled) {
          setCounts(data)
          setCountsError(false)
        }
      } catch {
        if (!cancelled) {
          setCounts(null)
          setCountsError(true)
        }
      }
    }

    loadCounts()

    return () => {
      cancelled = true
    }
  }, [reloadKey])

  useEffect(() => {
    let cancelled = false

    async function loadSenders() {
      try {
        const data = await fetchAllowedSenders()
        if (cancelled) return
        setSenders(data.items)
        setSendersError(null)
      } catch (error) {
        if (cancelled) return
        setSendersError(errorText(error, 'Could not load allowed senders.'))
      }
    }

    loadSenders()

    return () => {
      cancelled = true
    }
  }, [sendersReloadKey])

  useEffect(() => {
    let cancelled = false

    async function loadApplications() {
      try {
        const items = await fetchLinkableApplications()
        if (!cancelled) {
          setApplicationOptions(items.map(toOption))
          setApplicationsError(false)
        }
      } catch {
        if (!cancelled) {
          setApplicationOptions([])
          setApplicationsError(true)
        }
      }
    }

    loadApplications()

    return () => {
      cancelled = true
    }
  }, [applicationsReloadKey])

  const listError = loadError !== null && loadError.requestKey === requestKey ? loadError.message : null
  const items = loaded?.items ?? []
  const total = loaded?.total ?? 0
  const listStatus: 'skeleton' | 'refreshing' | 'ready' =
    loaded !== null && loaded.requestKey === requestKey
      ? 'ready'
      : loaded !== null && loaded.viewKey === viewKey
        ? 'refreshing'
        : 'skeleton'
  const selected = items.find((item) => item.id === selectedId) ?? null
  const filtersActive =
    filters.kind !== '' || filters.status !== '' || filters.emailClass !== '' || filters.linked !== ''
  const busyActive = busy !== null

  function handleFiltersChange(next: EmailFilters) {
    setFilters(next)
    setOffset(0)
    setNotice(null)
  }

  function handleClear() {
    setFilters(emptyEmailFilters)
    setOffset(0)
    setNotice(null)
  }

  function handleSelect(id: number) {
    setSelectedId(id)
    setDetailError(null)
  }

  function handlePrevious() {
    setOffset((current) => Math.max(0, current - EMAIL_PAGE_SIZE))
    setNotice(null)
  }

  function handleNext() {
    setOffset((current) => (current + EMAIL_PAGE_SIZE >= total ? current : current + EMAIL_PAGE_SIZE))
    setNotice(null)
  }

  async function handleLink(applicationId: number | null) {
    if (selected === null || busyRef.current) return
    const id = selected.id
    busyRef.current = true
    setBusy('link')
    setDetailError(null)
    setNotice(null)
    try {
      const updated = await linkEmail(id, applicationId)
      setLoaded((current) =>
        current === null
          ? current
          : { ...current, items: current.items.map((item) => (item.id === id ? updated : item)) },
      )
      setNotice({ message: applicationId === null ? 'Email unlinked.' : 'Email linked.', tone: 'ok' })
      setReloadKey((value) => value + 1)
    } catch (error) {
      if (error instanceof ApiError && error.status === 404 && error.detail === 'Email not found') {
        setNotice({ message: GONE_TEXT, tone: 'warn' })
        setReloadKey((value) => value + 1)
        return
      }
      setDetailError(errorText(error, 'Could not update the link.'))
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }

  async function handleToggle(id: number, enabled: boolean) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy('toggle')
    setBusyId(id)
    setSendersError(null)
    try {
      const updated = await setAllowedSenderEnabled(id, enabled)
      setSenders((current) =>
        current === null ? current : current.map((item) => (item.id === id ? updated : item)),
      )
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setSendersReloadKey((value) => value + 1)
      }
      setSendersError(errorText(error, 'Could not update the sender.'))
    } finally {
      busyRef.current = false
      setBusy(null)
      setBusyId(null)
    }
  }

  async function handleAdd(sender: string, kind: EmailKind): Promise<boolean> {
    if (busyRef.current) return false
    busyRef.current = true
    setBusy('add')
    setSendersError(null)
    setNotice(null)
    try {
      const created = await addAllowedSender(sender, kind)
      setSenders((current) => (current === null ? [created] : [...current, created]))
      setNotice({ message: 'Sender added.', tone: 'ok' })
      return true
    } catch (error) {
      setSendersError(errorText(error, 'Could not add the sender.'))
      return false
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }

  async function handleProcess(limit: number) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy('process')
    setNotice(null)
    setProcessResult(null)
    try {
      const result = await processEmails(limit)
      setProcessResult(result)
      setConfirm(null)
      setReloadKey((value) => value + 1)
    } catch (error) {
      setNotice({ message: errorText(error, 'Could not process emails.'), tone: 'err' })
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }

  async function handleSync() {
    if (busyRef.current) return
    busyRef.current = true
    setBusy('sync')
    setNotice(null)
    try {
      const started = await startEmailSync()
      setConfirm(null)
      setNotice({
        message: `Email sync started (run ${started.run_id}). It runs in the background, and the result appears in Job Hunter history.`,
        tone: 'ok',
      })
    } catch (error) {
      setNotice({ message: errorText(error, 'Could not start the email sync.'), tone: 'err' })
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }

  async function handlePreview() {
    if (busyRef.current) return
    busyRef.current = true
    setBusy('preview')
    setNotice(null)
    setPreview(null)
    try {
      const result = await previewEmailSync()
      setPreview(result)
    } catch (error) {
      setNotice({ message: errorText(error, 'Could not preview the email filter.'), tone: 'err' })
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }

  function renderList() {
    if (listError !== null) {
      return (
        <div>
          <ErrorState message={listError} onRetry={() => setReloadKey((value) => value + 1)} />
        </div>
      )
    }
    if (listStatus === 'skeleton') {
      return <EmailListSkeleton />
    }
    return (
      <EmailList
        items={items}
        offset={offset}
        total={total}
        selectedId={selectedId}
        disabled={busyActive || listStatus !== 'ready'}
        refreshing={listStatus === 'refreshing'}
        filtersActive={filtersActive}
        onSelect={handleSelect}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onClearFilters={handleClear}
      />
    )
  }

  function renderSenders() {
    if (senders === null && sendersError !== null) {
      return (
        <SettingsBlock id="allowed-senders" title="Allowed senders" description={ALLOWED_SENDERS_DESCRIPTION}>
          <ErrorState message={sendersError} onRetry={() => setSendersReloadKey((value) => value + 1)} />
        </SettingsBlock>
      )
    }
    if (senders === null) {
      return (
        <SettingsBlock id="allowed-senders" title="Allowed senders" description={ALLOWED_SENDERS_DESCRIPTION}>
          <div aria-hidden="true" className="space-y-3 p-5">
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
          </div>
        </SettingsBlock>
      )
    }
    return (
      <AllowedSendersCard
        senders={senders}
        busyId={busyId}
        adding={busy === 'add'}
        disabled={busyActive}
        error={sendersError}
        onToggle={handleToggle}
        onAdd={handleAdd}
      />
    )
  }

  return (
    <div>
      <PageHeader
        eyebrow="READ-ONLY GMAIL"
        title="Application Emails"
        description="Emails that match your allowed senders or the email filter. Only the sender, subject and a short snippet are sent to the AI."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePreview}
              disabled={busyActive}
              className={outlineButton}
            >
              <Search size={16} aria-hidden="true" />
              Preview filter
            </button>
            <button
              type="button"
              onClick={() => setConfirm('process')}
              disabled={busyActive}
              className={outlineButton}
            >
              <Sparkles size={16} aria-hidden="true" />
              Process Emails
            </button>
            <button
              type="button"
              onClick={() => setConfirm('sync')}
              disabled={busyActive}
              className={primaryButton}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Sync Gmail
            </button>
          </div>
        }
      />

      {confirm !== null && (
        <div className="mb-6">
          <EmailActionConfirm
            key={confirm}
            mode={confirm}
            busy={busy === confirm}
            onConfirm={(limit) => {
              if (confirm === 'process') void handleProcess(limit)
              else void handleSync()
            }}
            onCancel={() => setConfirm(null)}
          />
        </div>
      )}

      {busy === 'process' && (
        <p role="status" className="mb-6 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          Processing emails with Groq. This can take a while.
        </p>
      )}

      {busy === 'preview' && (
        <p role="status" className="mb-6 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          Counting matching emails in Gmail. This can take up to a minute.
        </p>
      )}

      {notice !== null && (
        <p role="status" className={`mb-6 rounded-lg px-4 py-3 text-sm ${noticeClasses[notice.tone]}`}>
          {notice.message}
        </p>
      )}

      {processResult !== null && (
        <div className="mb-6">
          <ProcessResultCard result={processResult} onDismiss={() => setProcessResult(null)} />
        </div>
      )}

      {preview !== null && (
        <div className="mb-6">
          <PreviewResultCard preview={preview} onDismiss={() => setPreview(null)} />
        </div>
      )}

      {countsError ? (
        <div className={`${cardClass} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}>
          <p className="text-sm text-ink-muted">Could not load the email counts.</p>
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="h-9 rounded-lg px-3 text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-soft"
          >
            Retry
          </button>
        </div>
      ) : (
        <dl className={`${cardClass} grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0`}>
          {counts === null
            ? [0, 1, 2].map((index) => (
                <div key={index} className="flex items-center gap-3 px-5 py-4">
                  <SkeletonBlock className="h-5 w-5 shrink-0" />
                  <div>
                    <SkeletonBlock className="h-4 w-24" />
                    <SkeletonBlock className="mt-1.5 h-6 w-10" />
                  </div>
                </div>
              ))
            : [
                { label: 'Unprocessed', value: counts.unprocessed, Icon: Clock, tone: 'text-warn-ink' },
                { label: 'Errors', value: counts.errors, Icon: CircleAlert, tone: 'text-err-ink' },
                { label: 'Unlinked application emails', value: counts.unlinked, Icon: Unlink, tone: 'text-accent-ink' },
              ].map(({ label, value, Icon, tone }) => (
                <div key={label} className="flex items-center gap-3 px-5 py-4">
                  <Icon size={18} aria-hidden="true" className={`shrink-0 ${tone}`} />
                  <div className="min-w-0">
                    <dt className="text-[13px] text-ink-muted">{label}</dt>
                    <dd className="font-display text-xl leading-tight text-ink">{value}</dd>
                  </div>
                </div>
              ))}
        </dl>
      )}

      <div className="mt-6 grid items-start gap-6 min-[1050px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section
          aria-label="Email list"
          className="min-w-0 rounded-card border border-line bg-surface shadow-card"
        >
          <div className="border-b border-line px-5 py-4">
            <EmailsFilterBar
              filters={filters}
              disabled={busyActive}
              onChange={handleFiltersChange}
              onClear={handleClear}
            />
          </div>
          {renderList()}
        </section>
        <div className="min-w-0 min-[1050px]:sticky min-[1050px]:top-6">
          {listStatus === 'skeleton' && listError === null ? (
            <EmailDetailSkeleton />
          ) : (
            <EmailDetailPanel
              email={selected}
              applicationOptions={applicationOptions}
              applicationsError={applicationsError}
              busy={busy === 'link'}
              disabled={busyActive}
              error={detailError}
              onLink={handleLink}
              onRetryApplications={() => setApplicationsReloadKey((value) => value + 1)}
            />
          )}
        </div>
      </div>

      <div className="mt-8 lg:mt-10">{renderSenders()}</div>
    </div>
  )
}
