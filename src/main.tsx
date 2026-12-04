import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Warm the network-first navigation cache after the service worker claims the first visit.
if ('serviceWorker' in navigator) {
  let warmed = false
  const warmNavigationCache = () => {
    if (warmed || !navigator.serviceWorker.controller) return
    warmed = true
    fetch('./', { cache: 'no-store' }).catch(() => undefined)
  }
  navigator.serviceWorker.addEventListener('controllerchange', warmNavigationCache, { once: true })
  navigator.serviceWorker.ready.then(warmNavigationCache)
}
