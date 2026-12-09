import { NavLink } from 'react-router-dom'
import aiLogo from '../assets/ai-logo.png'
import { navItems } from '../lib/nav'

type SidebarProps = {
  onNavigate?: () => void
  unread?: number
  solid?: boolean
}

export default function Sidebar({ onNavigate, unread = 0, solid = false }: SidebarProps) {
  return (
    <aside className={`flex w-[242px] shrink-0 flex-col overflow-y-auto overscroll-contain border-r border-line ${solid ? 'bg-surface-solid' : 'bg-sidebar'} px-4 pb-6 pt-6`}>
      <div className="flex items-center gap-3 px-2 pb-6">
        <img
          src={aiLogo}
          alt=""
          className="h-9 w-9 shrink-0 rounded-[10px] shadow-card ring-1 ring-line"
        />
        <div className="min-w-0">
          <p className="font-display text-base font-semibold leading-tight text-ink">AI Job Tracker</p>
          <p className="text-[13px] text-ink-subtle">Personal workspace</p>
        </div>
      </div>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `relative flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150 sm:min-h-9 ${
                isActive
                  ? 'bg-accent-soft text-accent-soft-ink before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-accent-600'
                  : 'text-ink-muted hover:bg-sunken hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={`shrink-0 ${isActive ? 'text-accent-soft-ink' : ''}`}
                />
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
        ))}
      </nav>
      <div className="mt-auto flex shrink-0 flex-col gap-3 px-2 pb-2 pt-4">
        <p className="text-[13px] leading-snug text-ink-subtle">Local workspace · Asia/Manila · read-only Gmail</p>
      </div>
    </aside>
  )
}
