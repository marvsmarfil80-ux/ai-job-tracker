import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  CircleAlert,
  ListFilter,
  Mail,
  MailCheck,
  RefreshCw,
  RotateCcw,
  Trash2,
  Unlink,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import SkeletonBlock from '../components/SkeletonBlock'
import ErrorState from '../components/ErrorState'
import EmailList, { EmailListSkeleton } from '../components/EmailList'
import EmailDetailPanel, { EmailDetailSkeleton } from '../components/EmailDetailPanel'
import AllowedSendersCard from '../components/AllowedSendersCard'
import SettingsBlock from '../components/SettingsBlock'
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
  setEmailsArchived,
  startEmailSync,
} from '../lib/emails'
import { useMediaQuery } from '../lib/useMediaQuery'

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
  undo?: { ids: number[]; archived: boolean }
}

type Busy = 'process' | 'sync' | 'preview' | 'link' | 'add' | 'toggle' | 'archive'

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
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-surface-solid px-4 text-sm font-medium text-ink shadow-control transition-colors duration-150 enabled:hover:bg-sunken enabled:motion-safe:hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-50'

const primaryButton =
  'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-accent-600 px-4 text-sm font-medium text-white transition-colors duration-150 enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50'

const narrowBackButton =
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-surface-solid px-3 text-sm font-medium text-ink shadow-control transition-colors duration-150 enabled:hover:bg-sunken'

const narrowDeleteButton =
  'inline-flex h-10 items-center gap-1 whitespace-nowrap rounded-lg border border-control-crimson bg-control-bg px-3 text-sm font-medium text-control-crimson-text transition-colors duration-150 enabled:hover:bg-control-crimson-hover disabled:cursor-not-allowed disabled:opacity-50'

const narrowRestoreButton =
  'inline-flex h-10 items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-control-bg px-3 text-sm font-medium text-ink transition-colors duration-150 enabled:hover:bg-control-green-hover disabled:cursor-not-allowed disabled:opacity-50'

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
  const [trash, setTrash] = useState(false)
  const [checkedIds, setCheckedIds] = useState<number[]>([])
  const [selectionMode, setSelectionMode] = useState(false)
  const [narrowOpen, setNarrowOpen] = useState(false)
  const isWide = useMediaQuery('(min-width: 1050px)')
  const busyRef = useRef(false)
  const detailRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const narrowReturnRef = useRef<{ scrollTop: number; id: number } | null>(null)

  const viewKey = JSON.stringify({ filters, trash })
  const requestKey = `${viewKey}|${offset}|${reloadKey}`

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const list = await fetchEmails(filters, offset, trash)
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
  }, [filters, offset, requestKey, viewKey, trash])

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

  useEffect(() => {
    const node = scrollRef.current
    if (node !== null) node.scrollTop = 0
  }, [selectedId])

  useEffect(() => {
    if (isWide || !narrowOpen) return
    const node = backRef.current
    if (node === null) return
    node.scrollIntoView({ block: 'start' })
    node.focus({ preventScroll: true })
  }, [isWide, narrowOpen, selectedId])

  useEffect(() => {
    if (narrowOpen || isWide) return
    const pending = narrowReturnRef.current
    if (pending === null) return
    narrowReturnRef.current = null
    const main = document.querySelector('main')
    if (main !== null) main.scrollTop = pending.scrollTop
    const row = document.querySelector<HTMLButtonElement>(`[data-email-row-id="${pending.id}"]`)
    row?.focus({ preventScroll: true })
  }, [narrowOpen, isWide])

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
  const checked = checkedIds.filter((id) => items.some((item) => item.id === id))

  function handleFiltersChange(next: EmailFilters) {
    setFilters(next)
    setOffset(0)
    setCheckedIds([])
    setSelectionMode(false)
    setNarrowOpen(false)
    setNotice(null)
  }

  function handleClear() {
    setFilters(emptyEmailFilters)
    setOffset(0)
    setCheckedIds([])
    setSelectionMode(false)
    setNarrowOpen(false)
    setNotice(null)
  }

  function handleViewChange(next: boolean) {
    if (next === trash) return
    setTrash(next)
    setOffset(0)
    setCheckedIds([])
    setSelectionMode(false)
    setNarrowOpen(false)
    setNotice(null)
  }

  function handleToggleChecked(id: number) {
    setCheckedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    )
  }

  function handleToggleAll() {
    setCheckedIds(checked.length === items.length ? [] : items.map((item) => item.id))
  }

  function handleStartSelection() {
    setSelectionMode(true)
  }

  function handleCancelSelection() {
    setSelectionMode(false)
    setCheckedIds([])
  }

  async function runArchive(ids: number[], archived: boolean, undo: boolean): Promise<boolean> {
    if (ids.length === 0 || busyRef.current) return false
    busyRef.current = true
    setBusy('archive')
    setNotice(null)
    try {
      const result = await setEmailsArchived(ids, archived)
      if (!undo) {
        setCheckedIds([])
        setSelectionMode(false)
      }
      setReloadKey((value) => value + 1)
      const count = result.updated.length
      const base = archived
        ? count === 1
          ? '1 email moved to Trash.'
          : `${count} emails moved to Trash.`
        : count === 1
          ? '1 email restored.'
          : `${count} emails restored.`
      const missing = result.not_found.length
      const message = missing > 0 ? `${base} ${missing} no longer exist.` : base
      setNotice({
        message,
        tone: missing > 0 ? 'warn' : 'ok',
        undo: !undo && result.updated.length > 0 ? { ids: result.updated, archived: !archived } : undefined,
      })
      return true
    } catch (error) {
      setNotice({
        message: errorText(
          error,
          archived ? 'Could not move the emails to Trash.' : 'Could not restore the emails.',
        ),
        tone: 'err',
      })
      return false
    } finally {
      busyRef.current = false
      setBusy(null)
    }
  }

  function handleBulkAction() {
    void runArchive(checked, !trash, false)
  }

  function handleSelectRow(id: number) {
    setSelectedId(id)
    setDetailError(null)
    if (!isWide) {
      const main = document.querySelector('main')
      narrowReturnRef.current = { scrollTop: main?.scrollTop ?? 0, id }
      setNarrowOpen(true)
    }
  }

  function handleBack() {
    setNarrowOpen(false)
  }

  async function handleNarrowArchive() {
    if (selected === null) return
    const ok = await runArchive([selected.id], !trash, false)
    if (ok) setNarrowOpen(false)
  }

  function handlePrevious() {
    setOffset((current) => Math.max(0, current - EMAIL_PAGE_SIZE))
    setCheckedIds([])
    setSelectionMode(false)
    setNarrowOpen(false)
    setNotice(null)
  }

  function handleNext() {
    setOffset((current) => (current + EMAIL_PAGE_SIZE >= total ? current : current + EMAIL_PAGE_SIZE))
    setCheckedIds([])
    setSelectionMode(false)
    setNarrowOpen(false)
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
        key={isWide ? 'wide' : 'narrow'}
        items={items}
        offset={offset}
        total={total}
        selectedId={selectedId}
        disabled={busyActive || listStatus !== 'ready'}
        refreshing={listStatus === 'refreshing'}
        filtersActive={filtersActive}
        filters={filters}
        trash={trash}
        narrow={!isWide}
        selectionMode={selectionMode}
        checkedIds={checked}
        onToggleChecked={handleToggleChecked}
        onToggleAll={handleToggleAll}
        onStartSelection={handleStartSelection}
        onCancelSelection={handleCancelSelection}
        onBulkAction={handleBulkAction}
        onSelectRow={handleSelectRow}
        onArchiveOne={(id) => void runArchive([id], !trash, false)}
        onViewChange={handleViewChange}
        onFiltersChange={handleFiltersChange}
        onPrevious={handlePrevious}
        onNext={handleNext}
        onClearFilters={handleClear}
      />
    )
  }

  function renderDetail() {
    if (listStatus === 'skeleton' && listError === null) {
      return <EmailDetailSkeleton />
    }
    return (
      <EmailDetailPanel
        email={selected}
        applicationOptions={applicationOptions}
        applicationsError={applicationsError}
        busy={busy === 'link'}
        disabled={busyActive}
        error={detailError}
        onLink={handleLink}
        onRetryApplications={() => setApplicationsReloadKey((value) => value + 1)}
        panelRef={detailRef}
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
              <ListFilter size={16} aria-hidden="true" />
              Preview filter
            </button>
            <button
              type="button"
              onClick={() => setConfirm('process')}
              disabled={busyActive}
              className={outlineButton}
            >
              <MailCheck size={16} aria-hidden="true" />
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
        <div
          role="status"
          className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm ${noticeClasses[notice.tone]}`}
        >
          <span>{notice.message}</span>
          {notice.undo !== undefined && (
            <button
              type="button"
              disabled={busyActive}
              onClick={() => {
                if (notice.undo !== undefined) {
                  void runArchive(notice.undo.ids, notice.undo.archived, true)
                }
              }}
              className="shrink-0 font-medium underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Undo
            </button>
          )}
        </div>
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
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {counts === null
            ? [0, 1, 2].map((index) => (
                <div key={index} className="rounded-card border border-line bg-surface px-4 py-3 shadow-card">
                  <SkeletonBlock className="h-4 w-24" />
                  <SkeletonBlock className="mt-1.5 h-6 w-10" />
                </div>
              ))
            : [
                { label: 'Unprocessed', value: counts.unprocessed, icon: Mail, tone: 'bg-warn-soft text-warn-ink' },
                { label: 'Errors', value: counts.errors, icon: CircleAlert, tone: 'bg-err-soft text-err-ink' },
                { label: 'Unlinked application emails', value: counts.unlinked, icon: Unlink, tone: 'bg-accent-soft text-accent-soft-ink' },
              ].map(({ label, value, icon: Icon, tone }) => (
                <div key={label} className="min-w-0 rounded-card border border-line bg-surface px-4 py-3 shadow-card">
                  <dt className="flex items-center gap-2 text-[13px] text-ink-muted">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 wrap-break-word">{label}</span>
                  </dt>
                  <dd
                    className={`mt-1 font-display text-2xl tabular-nums ${
                      value === 0 ? 'text-ink-subtle' : 'text-ink'
                    }`}
                  >
                    {value}
                  </dd>
                </div>
              ))}
        </dl>
      )}

      {isWide ? (
        <div className="mt-6 grid items-start gap-6 min-[1050px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section
            aria-label="Email list"
            className="min-w-0 rounded-card border border-line bg-surface shadow-card"
          >
            {renderList()}
          </section>
          <div
            ref={scrollRef}
            role="region"
            aria-label="Email details"
            tabIndex={0}
            className="min-w-0 min-[1050px]:sticky min-[1050px]:top-6 min-[1050px]:max-h-[calc(100vh-3rem)] min-[1050px]:overflow-y-auto min-[1050px]:overscroll-contain"
          >
            {renderDetail()}
          </div>
        </div>
      ) : (
        <div className="mt-6">
          {narrowOpen && selected !== null ? (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <button ref={backRef} type="button" onClick={handleBack} className={narrowBackButton}>
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back to list
                </button>
                <button
                  type="button"
                  onClick={() => void handleNarrowArchive()}
                  disabled={busyActive}
                  className={trash ? narrowRestoreButton : narrowDeleteButton}
                >
                  {trash ? (
                    <RotateCcw size={16} aria-hidden="true" />
                  ) : (
                    <Trash2 size={16} aria-hidden="true" />
                  )}
                  {trash ? 'Restore' : 'Delete'}
                </button>
              </div>
              {renderDetail()}
            </div>
          ) : (
            <section
              aria-label="Email list"
              className="min-w-0 rounded-card border border-line bg-surface shadow-card"
            >
              {renderList()}
            </section>
          )}
        </div>
      )}

      <div className="mt-8 lg:mt-10">{renderSenders()}</div>
    </div>
  )
}
