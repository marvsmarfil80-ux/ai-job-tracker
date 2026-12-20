import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { navItems } from '../lib/nav'

export default function HeaderSearch() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const results = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (term === '') return navItems
    return navItems.filter((item) => item.label.toLowerCase().includes(term))
  }, [query])

  const listVisible = open && results.length > 0

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])

  function go(to: string) {
    navigate(to)
    setQuery('')
    setOpen(false)
    setActive(0)
    inputRef.current?.blur()
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive((current) => (results.length === 0 ? 0 : (current + 1) % results.length))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setActive((current) =>
        results.length === 0 ? 0 : (current - 1 + results.length) % results.length,
      )
    } else if (event.key === 'Enter') {
      const target = results[active]
      if (open && target) {
        event.preventDefault()
        go(target.to)
      }
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      setQuery('')
      setActive(0)
      inputRef.current?.blur()
    }
  }

  return (
    <div ref={rootRef} className="relative hidden md:block">
      <div className="relative">
        <Search
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search pages"
          aria-autocomplete="list"
          aria-expanded={listVisible}
          aria-controls={listVisible ? listId : undefined}
          aria-activedescendant={listVisible && results[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          placeholder="Search pages"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className="h-10 w-44 rounded-full border border-control bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted 2xl:w-64 2xl:pr-16"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md bg-sunken px-1.5 py-0.5 text-[12px] font-medium text-ink-subtle 2xl:block"
        >
          Ctrl K
        </span>
      </div>
      {listVisible && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Pages"
          className="absolute right-0 top-full z-30 mt-1.5 w-72 rounded-2xl border border-line bg-surface-solid p-1.5 shadow-card"
        >
          {results.map(({ to, label, icon: Icon }, index) => (
            <li
              key={to}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => go(to)}
              onMouseEnter={() => setActive(index)}
              className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-sm ${
                index === active ? 'bg-active text-active-ink' : 'text-ink-muted'
              }`}
            >
              <Icon size={16} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      )}
      {open && results.length === 0 && (
        <div
          role="status"
          className="absolute right-0 top-full z-30 mt-1.5 w-72 rounded-2xl border border-line bg-surface-solid px-3 py-2.5 text-sm text-ink-muted shadow-card"
        >
          No pages found
        </div>
      )}
    </div>
  )
}
