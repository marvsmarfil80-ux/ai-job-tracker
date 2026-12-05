import { useEffect, useState } from 'react'
import { api } from './api'

export const UNREAD_EVENT = 'notifications:unread'

type CountResponse = {
  unread_count: number
}

export function publishUnreadCount(count: number) {
  window.dispatchEvent(new CustomEvent<number>(UNREAD_EVENT, { detail: count }))
}

export function useUnreadCount(pathname: string): number {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function refresh() {
      try {
        const data = await api.get<CountResponse>('/notifications', { limit: 1 })
        if (!cancelled && typeof data.unread_count === 'number') {
          setCount(data.unread_count)
        }
      } catch {
        if (!cancelled) {
          setCount(0)
        }
      }
    }

    function onVisible() {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }

    function onPublished(event: Event) {
      const value = (event as CustomEvent<number>).detail
      if (typeof value === 'number') {
        setCount(value)
      }
    }

    refresh()
    const timer = window.setInterval(onVisible, 60000)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(UNREAD_EVENT, onPublished)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(UNREAD_EVENT, onPublished)
    }
  }, [pathname])

  return count
}
