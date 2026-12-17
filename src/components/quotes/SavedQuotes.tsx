'use client'

import Link from 'next/link'
import { Bookmark, Copy, Trash2 } from 'lucide-react'
import { Citation } from '@/components/quotes/QuoteCard'
import { toast } from '@/components/common/Toast'
import { writeClipboard } from '@/lib/clipboard'
import { quoteClipboardText } from '@/lib/quote-text'
import { removeSaved, useSavedQuotesOnDevice } from '@/lib/saved'

export function SavedQuotes() {
  const saved = useSavedQuotesOnDevice()

  // Saved sayings live on this device, so the server cannot know them: show a quiet placeholder until read.
  if (saved === null) return <div className="saved-loading" aria-busy="true" aria-label="Loading saved sayings" />

  if (!saved.length) {
    return (
      <section className="state-panel" aria-labelledby="saved-empty">
        <Bookmark aria-hidden="true" />
        <h2 id="saved-empty">Nothing saved yet</h2>
        <p>Tap Save on any saying to keep it here.</p>
        <Link href="/quotes" className="btn btn-primary" data-tip="Find sayings to save">Browse sayings</Link>
      </section>
    )
  }

  return (
    <section aria-labelledby="saved-heading">
      <div className="results-heading-row">
        <div><span>{saved.length} saved</span><h2 id="saved-heading">Most recent first</h2></div>
      </div>
      <div className="quote-list">
        {saved.map((quote) => {
          const href = `/quotes/${quote.slug}`
          return (
            <article key={quote.slug} className="quote-row">
              <Link href={href} className="quote-row-text">
                {quote.arabicText ? <p dir="rtl" lang="ar" className="quote-arabic">{quote.arabicText}</p> : null}
                <p className="quote-english">{quote.englishText}</p>
              </Link>
              <footer className="quote-row-foot">
                <Citation scholarName={quote.scholarName} scholarSlug={quote.scholarSlug} sourceTitle={quote.sourceTitle} refNo={quote.refNo} />
                <div className="quote-row-actions">
                  <button type="button" className="btn btn-icon" aria-label="Copy quote" data-tip="Copy the text, with who said it and where it is from" onClick={async () => {
                    try { await writeClipboard(quoteClipboardText(quote, new URL(href, window.location.origin).toString())); toast('Copied with source') } catch { toast('Could not copy') }
                  }}><Copy aria-hidden="true" /></button>
                  <button type="button" className="btn btn-icon" aria-label="Remove from saved" data-tip="Remove from your saved sayings" onClick={() => { removeSaved(quote.slug); toast('Removed from saved') }}><Trash2 aria-hidden="true" /></button>
                </div>
              </footer>
            </article>
          )
        })}
      </div>
    </section>
  )
}
