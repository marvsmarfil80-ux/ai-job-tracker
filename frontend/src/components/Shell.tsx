import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Sidebar from './Sidebar'
import TopNav, { AccountLinks } from './TopNav'
import { navItems } from '../lib/nav'
import HeaderSearch from './HeaderSearch'
import { useUnreadCount } from '../lib/useUnreadCount'
import ThemeToggle from './ThemeToggle'

export default function Shell() {
  const { pathname } = useLocation()
  const unread = useUnreadCount(pathname)
  const current = navItems.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  )
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === pathname
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)

  function closeMenu() {
    setOpenAt(null)
    menuButtonRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpenAt(null)
        menuButtonRef.current?.focus()
        return
      }
      if (event.key !== 'Tab' || !drawerRef.current) return
      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])',
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  return (
    <div className="flex h-full flex-col bg-page-glass text-ink">
      <div
        id="mobile-menu"
        className={open ? 'fixed inset-0 z-40 flex min-[1340px]:hidden' : 'hidden'}
      >
        <div aria-hidden="true" className="absolute inset-0 bg-[rgb(0_0_0/0.55)]" onClick={closeMenu} />
        <div
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Main menu"
          className="relative flex h-full"
        >
          <Sidebar unread={unread} onNavigate={() => setOpenAt(null)} solid />
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close menu"
            onClick={closeMenu}
            className="absolute right-2 top-2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-btn-fill text-ink transition-[background-color,transform] duration-150 hover:bg-btn-fill-hover motion-safe:hover:scale-110 motion-safe:active:scale-95"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <header className="relative z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-chrome px-4 sm:px-6 min-[1340px]:h-[72px] min-[1340px]:gap-4 min-[1340px]:border-b-0 min-[1340px]:px-8">
        <button
          ref={menuButtonRef}
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpenAt(pathname)}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-btn-fill text-ink transition-[background-color,transform] duration-150 hover:bg-btn-fill-hover motion-safe:hover:scale-110 motion-safe:active:scale-95 min-[1340px]:hidden"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <nav aria-label="Breadcrumb" className="min-w-0 min-[1340px]:hidden">
          <ol className="flex min-w-0 items-center gap-2 text-sm">
            <li className="hidden text-ink-muted sm:block">Workspace</li>
            {current && (
              <>
                <li aria-hidden="true" className="hidden text-ink-subtle sm:block">
                  /
                </li>
                <li aria-current="page" className="truncate font-semibold text-ink">
                  {current.label}
                </li>
              </>
            )}
          </ol>
        </nav>
        <TopNav unread={unread} />
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <HeaderSearch />
          <div className="flex items-center gap-0.5 min-[1340px]:rounded-full min-[1340px]:bg-surface min-[1340px]:p-1 min-[1340px]:shadow-card">
            <ThemeToggle />
            <AccountLinks />
          </div>
        </div>
      </header>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1400px] px-4 pb-12 pt-6 sm:px-6 lg:flex lg:min-h-full lg:flex-col lg:px-8 lg:pt-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
