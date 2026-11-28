'use client'

import Link from 'next/link'
import { ArrowRight, Bookmark, Copy, Trash2 } from 'lucide-react'
import { toast } from '@/components/common/Toast'
import { writeClipboard } from '@/lib/clipboard'
import { quoteClipboardText } from '@/lib/quote-text'
import { removeSaved, useSavedQuotes } from '@/lib/saved'

export function SavedQuotes() {
  const saved = useSavedQuotes()

  if (!saved.length) {
    return (
      <section className="state-panel" aria-labelledby="saved-empty">
        <Bookmark aria-hidden="true" />
        <h2 id="saved-empty">Nothing saved yet</h2>
        <p>Tap the bookmark on any quote to keep it here.</p>
        <Link href="/quotes" className="btn btn-primary">Browse quotes <ArrowRight aria-hidden="true" /></Link>
      </section>
    )
  }

  return (
    <section aria-labelledby="saved-heading">
      <div className="results-heading-row">
        <div><span>{saved.length} {saved.length === 1 ? 'quote' : 'quotes'}</span><h2 id="saved-heading">Most recently saved</h2></div>
      </div>
      <div className="quote-list">
        {saved.map((quote) => {
          const href = `/quotes/${quote.slug}`
          return (
            <article key={quote.slug} className="quote-card">
              <header className="quote-card-header">
                <div className="quote-card-who">
                  {quote.scholarSlug ? <Link href={`/scholars/${quote.scholarSlug}`} className="quote-scholar">{quote.scholarName}</Link> : <span className="quote-scholar">{quote.scholarName}</span>}
                  {quote.sourceTitle ? <span className="quote-meta">{quote.sourceTitle}</span> : null}
                </div>
              </header>
              <Link href={href} className="quote-card-body">
                {quote.arabicText ? <p dir="rtl" lang="ar" className="quote-arabic">{quote.arabicText}</p> : null}
                <p className="quote-english">{quote.englishText}</p>
              </Link>
              <footer className="quote-card-footer">
                <div className="quote-card-controls">
                  <button type="button" className="btn btn-icon" aria-label="Copy quote" title="Copy quote" onClick={async () => {
                    try { await writeClipboard(quoteClipboardText(quote, new URL(href, window.location.origin).toString())); toast('Quote copied with attribution') } catch { toast('Could not copy') }
                  }}><Copy aria-hidden="true" /></button>
                  <button type="button" className="btn btn-icon" aria-label="Remove from saved" title="Remove from saved" onClick={() => { removeSaved(quote.slug); toast('Removed from saved') }}><Trash2 aria-hidden="true" /></button>
                  <Link href={href} className="link-arrow read-quote-link">Read <ArrowRight aria-hidden="true" /></Link>
                </div>
              </footer>
            </article>
          )
        })}
      </div>
    </section>
  )
}
