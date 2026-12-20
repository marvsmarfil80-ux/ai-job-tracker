import { NavLink } from 'react-router-dom'
import aiLogo from '../assets/ai-logo.png'
import { navItems } from '../lib/nav'
import HoverTip from './HoverTip'

type TopNavProps = {
  unread?: number
}

const mainItems = navItems.slice(0, -2)
const accountItems = navItems.slice(-2)

export default function TopNav({ unread = 0 }: TopNavProps) {
  return (
    <>
      <div className="hidden shrink-0 items-center gap-2.5 min-[1340px]:flex">
        <img src={aiLogo} alt="" className="h-10 w-10 shrink-0 rounded-xl shadow-card" />
        <p className="hidden font-display text-base font-semibold leading-tight text-ink 2xl:block">
          AI Job Tracker
        </p>
      </div>
      <div className="hidden min-w-0 flex-1 justify-center min-[1340px]:flex">
        <nav aria-label="Main" className="flex items-center gap-1 rounded-full bg-surface p-1.5 shadow-card">
          {mainItems.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex h-10 shrink-0 items-center whitespace-nowrap rounded-full px-3 text-sm transition-colors duration-150 2xl:px-4 ${
                  isActive
                    ? 'bg-active font-semibold text-active-ink'
                    : 'font-medium text-ink-muted hover:bg-btn-fill hover:text-ink'
                }`
              }
            >
              {label}
              {to === '/notifications' && unread > 0 && (
                <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-accent-600 px-1.5 text-[12px] text-white">
                  <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
                  <span className="sr-only">{unread} unread</span>
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </>
  )
}

export function AccountLinks() {
  return (
    <nav aria-label="Account" className="hidden items-center gap-0.5 min-[1340px]:flex">
      {accountItems.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          aria-label={label}
          className={({ isActive }) =>
            `group relative inline-flex h-10 w-10 items-center justify-center rounded-full transition-[background-color,transform] duration-150 motion-safe:hover:scale-110 motion-safe:active:scale-95 ${
              isActive ? 'bg-active text-active-ink' : 'text-ink hover:bg-btn-fill'
            }`
          }
        >
          <Icon size={18} aria-hidden="true" />
          <HoverTip label={label} />
        </NavLink>
      ))}
    </nav>
  )
}
