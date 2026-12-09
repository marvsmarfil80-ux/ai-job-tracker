import { useEffect, useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { List, RotateCcw, Trash2 } from 'lucide-react'
import type { EmailOut } from '../lib/emails'
import { isWebUrl, parseSender } from '../lib/emails'

type EmailRowMenuProps = {
  email: EmailOut
  trash: boolean
  anchor: DOMRect
  anchorEl: HTMLElement | null
  onView: () => void
  onSeeListings: () => void
  onArchive: () => void
  onClose: (refocus: boolean) => void
}

const itemBase =
  'flex min-h-11 w-full items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-sm transition-colors duration-150'

const itemClass = `${itemBase} text-ink hover:bg-control-green-hover focus-visible:bg-control-green-hover`

const deleteItemClass = `${itemBase} border border-control-crimson bg-control-bg text-control-crimson hover:bg-control-crimson-hover focus-visible:bg-control-crimson-hover`

export default function EmailRowMenu({
  email,
  trash,
  anchor,
  anchorEl,
  onArchive,
  onClose,
}: EmailRowMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)
  const jobs = email.jobs.filter((job) => isWebUrl(job.url))
  const sender = parseSender(email.sender)

  useLayoutEffect(() => {
    const el = menuRef.current
    if (el === null) return
    const margin = 8
    const width = el.offsetWidth
    const height = el.offsetHeight
    let left = anchor.right + margin
    if (left + width > window.innerWidth - margin) left = window.innerWidth - margin - width
    if (left < margin) left = margin
    let top = anchor.top
    if (top + height > window.innerHeight - margin) {
      top = Math.max(margin, anchor.bottom - height)
    }
    el.style.top = `${top}px`
    el.style.left = `${left}px`
    el.style.visibility = 'visible'
    el.focus({ preventScroll: true })
  }, [anchor])

  useEffect(() => {
    function handlePointer(event: PointerEvent) {
      const target = event.target as Node
      if (menuRef.current?.contains(target)) return
      if (anchorEl?.contains(target)) return
      onClose(false)
    }
    function handleLeave() {
      onClose(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    window.addEventListener('resize', handleLeave)
    window.addEventListener('scroll', handleLeave, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      window.removeEventListener('resize', handleLeave)
      window.removeEventListener('scroll', handleLeave, true)
    }
  }, [anchorEl, onClose])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    )
    const current = items.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose(true)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      items[(current + 1) % items.length]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      items[(current - 1 + items.length) % items.length]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      items[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      items[items.length - 1]?.focus()
    } else if (event.key === 'Tab') {
      onClose(false)
    }
  }

  function archive() {
    onClose(false)
    onArchive()
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      tabIndex={-1}
      aria-label="Email actions"
      onKeyDown={handleKeyDown}
      style={{ top: 0, left: 0, visibility: 'hidden' }}
      className="fixed z-50 w-60 max-w-[calc(100vw-1rem)] animate-menu-fade rounded-lg border border-line bg-surface-solid p-1.5 shadow-card"
    >
      <p className="truncate px-3 pt-1.5 pb-1 text-xs text-ink-muted">{sender.name}</p>
      {jobs.length > 0 && (
        <div className="flex min-h-11 items-center gap-3 px-3 py-2.5 text-sm text-ink-muted">
          <List size={16} aria-hidden="true" className="shrink-0" />
          {jobs.length} {jobs.length === 1 ? 'listing' : 'listings'}
        </div>
      )}
      <div role="separator" className="my-1.5 h-px bg-line" />
      <button
        type="button"
        role="menuitem"
        onClick={archive}
        className={trash ? itemClass : deleteItemClass}
      >
        {trash ? (
          <RotateCcw size={16} aria-hidden="true" className="shrink-0" />
        ) : (
          <Trash2 size={16} aria-hidden="true" className="shrink-0" />
        )}
        {trash ? 'Restore' : 'Delete'}
      </button>
    </div>,
    document.body,
  )
}