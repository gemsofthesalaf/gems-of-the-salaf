'use client'

import { Bookmark, BookmarkCheck, Copy, Share2 } from 'lucide-react'
import { toast } from '@/components/common/Toast'
import { writeClipboard } from '@/lib/clipboard'
import { quoteClipboardText, type ShareableQuote } from '@/lib/quote-text'
import { toggleSaved, useIsSaved } from '@/lib/saved'

export function QuoteCardActions({ quote, url }: { quote: ShareableQuote; url: string }) {
  const saved = useIsSaved(quote.slug)

  async function copy() {
    try {
      await writeClipboard(quoteClipboardText(quote, url))
      toast('Quote copied with attribution')
    } catch {
      toast('Could not copy — select the text instead')
    }
  }

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Gems of the Salaf', text: quoteClipboardText(quote, url).replace(`\n${url}`, ''), url })
        return
      }
      await writeClipboard(url)
      toast('Link copied')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      toast('Could not share')
    }
  }

  return (
    <>
      <button type="button" className="btn btn-icon" onClick={copy} aria-label="Copy quote" title="Copy quote">
        <Copy aria-hidden="true" />
      </button>
      <button
        type="button"
        className="btn btn-icon"
        onClick={() => toast(toggleSaved(quote) ? 'Saved to this device' : 'Removed from saved')}
        aria-pressed={saved}
        aria-label={saved ? 'Remove from saved' : 'Save quote'}
        title={saved ? 'Remove from saved' : 'Save quote'}
      >
        {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
      </button>
      <button type="button" className="btn btn-icon" onClick={share} aria-label="Share quote" title="Share quote">
        <Share2 aria-hidden="true" />
      </button>
    </>
  )
}
