import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, Search, SearchX } from 'lucide-react'

export const metadata: Metadata = { title: 'Page not found', robots: { index: false, follow: false } }

export default function NotFound() {
  return (
    <div className="page-shell status-page">
      <SearchX aria-hidden="true" />
      <span className="kicker">404</span>
      <h1>This page could not be found.</h1>
      <p>The link may be old, or the quote may have been moved.</p>
      <div className="button-row">
        <Link href="/" className="btn"><ArrowLeft aria-hidden="true" /> Home</Link>
        <Link href="/quotes" className="btn btn-primary"><Search aria-hidden="true" /> Search quotes</Link>
      </div>
    </div>
  )
}
