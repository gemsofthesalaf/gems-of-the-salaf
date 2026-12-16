import type { Metadata } from 'next'
import { SavedQuotes } from '@/components/quotes/SavedQuotes'

export const metadata: Metadata = {
  title: 'Saved sayings',
  description: 'Sayings you have saved on this device.',
  robots: { index: false, follow: true },
}

export default function SavedPage() {
  return (
    <div className="page-shell">
      <header className="page-header">
        <h1>Saved sayings</h1>
        <p>Saved on this device only. No account needed.</p>
      </header>
      <SavedQuotes />
    </div>
  )
}
