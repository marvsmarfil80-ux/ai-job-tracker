import { NavLink } from 'react-router-dom'
import aiLogo from '../assets/ai-logo.png'
import { navItems } from '../lib/nav'

type SidebarProps = {
  onNavigate?: () => void
  unread?: number
  solid?: boolean
}

export default function Sidebar({ onNavigate, unread = 0, solid = false }: SidebarProps) {
  const mainItems = navItems.slice(0, -2)
  const pinnedItems = navItems.slice(-2)

  function renderLink({ to, label, icon: Icon }: (typeof navItems)[number]) {
    return (
      <NavLink
        key={to}
        to={to}
        onClick={onNavigate}
        className={({ isActive }) =>
          `relative flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-[15px] font-medium transition-colors duration-150 ${
            isActive
              ? 'bg-sunken font-semibold text-ink before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-accent-600'
              : 'text-ink-muted hover:bg-skeleton hover:text-ink'
          }`
        }
      >
        {() => (
          <>
            <Icon size={20} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
            {label}
            {to === '/notifications' && unread > 0 && (
              <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-accent-600 px-1.5 text-[12px] text-white">
                <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
                <span className="sr-only">{unread} unread</span>
              </span>
            )}
          </>
        )}
      </NavLink>
    )
  }

  return (
    <aside className={`flex w-[248px] shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-line ${solid ? 'bg-surface-solid' : 'bg-sidebar'} px-3 pb-4 pt-5`}>
      <div className="flex items-center gap-2.5 px-2 pb-4">
        <img
          src={aiLogo}
          alt=""
          className="h-9 w-9 shrink-0 rounded-[10px] shadow-card ring-1 ring-line"
        />
        <p className="min-w-0 font-display text-base font-semibold leading-tight text-ink">AI Job Tracker</p>
      </div>
      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {mainItems.map(renderLink)}
      </nav>
      <div className="mt-auto border-t border-line pt-2">
        <nav aria-label="Account" className="flex flex-col gap-0.5">
          {pinnedItems.map(renderLink)}
        </nav>
      </div>
    </aside>
  )
}
