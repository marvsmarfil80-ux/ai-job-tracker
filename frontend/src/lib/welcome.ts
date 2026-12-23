const storageKey = 'welcome-seen'
let seenThisLoad = false

export function hasSeenWelcome(): boolean {
  if (seenThisLoad) return true
  try {
    return window.sessionStorage.getItem(storageKey) === '1'
  } catch {
    return false
  }
}

export function markWelcomeSeen(): void {
  seenThisLoad = true
  try {
    window.sessionStorage.setItem(storageKey, '1')
  } catch {
    return
  }
}
