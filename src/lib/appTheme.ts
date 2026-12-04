import { useSyncExternalStore } from 'react'

export type AppTheme = 'dark' | 'light'

const THEME_KEY = 'mobile-novel-reader:app-theme'
const THEME_COLORS: Record<AppTheme, string> = { dark: '#252527', light: '#eceae4' }

function loadTheme(): AppTheme {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    if (stored === 'dark' || stored === 'light') return stored
  } catch {
    // localStorage can be unavailable (private mode); fall back to the default.
  }
  return 'dark'
}

let currentTheme: AppTheme = loadTheme()
const listeners = new Set<() => void>()

function applyTheme(theme: AppTheme): void {
  document.documentElement.dataset.appTheme = theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[theme])
}

applyTheme(currentTheme)

export function getAppTheme(): AppTheme {
  return currentTheme
}

export function setAppTheme(next: AppTheme): void {
  if (next === currentTheme) return
  currentTheme = next
  try {
    localStorage.setItem(THEME_KEY, next)
  } catch {
    // A missing localStorage only means the choice is not persisted.
  }
  applyTheme(next)
  listeners.forEach((listener) => listener())
}

export function toggleAppTheme(): void {
  setAppTheme(currentTheme === 'dark' ? 'light' : 'dark')
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useAppTheme(): AppTheme {
  return useSyncExternalStore(subscribe, getAppTheme)
}
