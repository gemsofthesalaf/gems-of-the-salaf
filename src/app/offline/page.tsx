import type { Metadata } from 'next'
import Link from 'next/link'
import { Bookmark, Home, WifiOff } from 'lucide-react'

export const metadata: Metadata = { title: 'Offline', robots: { index: false, follow: false } }

/** Shown by the service worker for pages that were never saved while the reader is offline. */
export default function Offline() {
  return (
    <div className="page-shell status-page">
      <WifiOff aria-hidden="true" />
      <h1>This page is not available offline.</h1>
      <p>Sayings you have opened before, and the ones you saved, can still be read.</p>
      <div className="button-row">
        <Link href="/" className="btn"><Home aria-hidden="true" /> Home</Link>
        <Link href="/saved" className="btn btn-primary"><Bookmark aria-hidden="true" /> Saved sayings</Link>
      </div>
    </div>
  )
}
