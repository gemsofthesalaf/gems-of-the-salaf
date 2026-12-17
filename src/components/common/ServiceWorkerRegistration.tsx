'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'

const subscribeOnline = (notify: () => void) => {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => { window.removeEventListener('online', notify); window.removeEventListener('offline', notify) }
}

/**
 * Registers the offline-reading service worker (production builds only) and tells the reader
 * when what they see is a saved copy: when the device is offline, or when the server could not be
 * reached and the service worker answered from its cache. A saved copy is never shown silently.
 */
export function ServiceWorkerRegistration() {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)
  const [servedFromCache, setServedFromCache] = useState(false)
  // Moving to another page loads it fresh from the server, so the notice no longer applies.
  const pathname = usePathname()
  const [shownFor, setShownFor] = useState(pathname)
  if (shownFor !== pathname) { setShownFor(pathname); setServedFromCache(false) }

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'gems:served-from-cache') setServedFromCache(Boolean(event.data.value))
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    navigator.serviceWorker.controller?.postMessage({ type: 'gems:was-cached' })
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [])

  if (online && !servedFromCache) return null
  return (
    <div className="saved-copy-banner" role="status">
      {online
        ? 'The site could not be reached, so this is a saved copy. It may be out of date.'
        : 'You are offline. This is a saved copy and may be out of date.'}
    </div>
  )
}
