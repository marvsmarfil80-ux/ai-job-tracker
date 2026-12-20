import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import HoverTip from './HoverTip'

function readStored(): 'light' | 'dark' | null {
  try {
    const value = localStorage.getItem('theme')
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function writeStored(value: 'light' | 'dark'): boolean {
  try {
    localStorage.setItem('theme', value)
    return true
  } catch {
    return false
  }
}

function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
}

export default function ThemeToggle() {
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains('dark'),
  )

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => {
      if (readStored() === null) {
        applyTheme(event.matches)
        setDark(event.matches)
      }
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  function toggle() {
    const next = !dark
    applyTheme(next)
    setDark(next)
    writeStored(next ? 'dark' : 'light')
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label="Dark mode"
      className="group relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-btn-fill text-ink transition-[background-color,transform] duration-150 hover:bg-btn-fill-hover motion-safe:hover:scale-110 motion-safe:active:scale-95 min-[1340px]:bg-transparent min-[1340px]:hover:bg-btn-fill"
    >
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      <HoverTip label="Dark mode" />
    </button>
  )
}
