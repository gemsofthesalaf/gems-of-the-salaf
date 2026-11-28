import type { Metadata } from 'next'
import { SavedQuotes } from '@/components/quotes/SavedQuotes'

export const metadata: Metadata = {
  title: 'Saved quotes',
  description: 'Quotes you have saved on this device.',
  robots: { index: false, follow: true },
}

export default function SavedPage() {
  return (
    <div className="page-shell">
      <header className="page-header">
        <span className="page-kicker">Your collection</span>
        <h1>Saved quotes</h1>
        <p>Saved on this device only. No account needed.</p>
      </header>
      <SavedQuotes />
    </div>
  )
}
