'use client'

import { useRef, useState } from 'react'
import { usePopover } from '@/lib/use-popover'
import { Bookmark, BookmarkCheck, Copy, MoreHorizontal, Share2 } from 'lucide-react'
import { toast } from '@/components/common/Toast'
import { writeClipboard } from '@/lib/clipboard'
import { quoteClipboardText, type ShareableQuote } from '@/lib/quote-text'
import { toggleSaved, useIsSaved } from '@/lib/saved'
import { opensUpward } from '@/lib/menu-position'

/**
 * Copy / Save / Share for one saying.
 * "menu": a single ⋯ button per list row, so long lists stay calm.
 * "labeled": visible, named buttons for the featured saying on the home page.
 */
export function QuoteCardActions({ quote, url, variant = 'menu' }: { quote: ShareableQuote; url: string; variant?: 'menu' | 'labeled' }) {
  const saved = useIsSaved(quote.slug)
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const close = usePopover(ref, open, setOpen)

  async function copy() {
    close()
    try {
      await writeClipboard(quoteClipboardText(quote, url))
      toast('Copied with source')
    } catch {
      toast('Could not copy. Select the text instead.')
    }
  }

  async function share() {
    close()
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Gems of the Salaf', text: quoteClipboardText(quote, url).replace(`\n${url}`, ''), url })
        return
      }
      await writeClipboard(url)
      toast('Link copied')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      // Same fallback as the saying page: if the share sheet fails, copy the link instead.
      try { await writeClipboard(url); toast('Link copied') } catch { toast('Could not share') }
    }
  }

  function save() {
    close()
    toast(toggleSaved(quote) ? 'Saved' : 'Removed from saved')
  }

  if (variant === 'labeled') {
    return (
      <div className="labeled-actions">
        <button type="button" className="btn btn-primary" onClick={share}><Share2 aria-hidden="true" /> Share</button>
        <button type="button" className="btn" onClick={save} aria-pressed={saved}>
          {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />} {saved ? 'Saved' : 'Save'}
        </button>
        <button type="button" className="btn" onClick={copy}><Copy aria-hidden="true" /> Copy</button>
      </div>
    )
  }

  return (
    <div className="menu-anchor row-menu" ref={ref}>
      <button type="button" className="btn btn-icon" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={(event) => { setUp(opensUpward(event.currentTarget)); setOpen((value) => !value) }}>
        <MoreHorizontal aria-hidden="true" />
      </button>
      {open ? (
        <div className={up ? 'menu menu-right menu-up' : 'menu menu-right'} role="menu" aria-label="Saying actions">
          <button type="button" role="menuitem" onClick={copy}><Copy aria-hidden="true" /> Copy with source</button>
          <button type="button" role="menuitem" onClick={save}>{saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />} {saved ? 'Remove from saved' : 'Save'}</button>
          <button type="button" role="menuitem" onClick={share}><Share2 aria-hidden="true" /> Share</button>
        </div>
      ) : null}
    </div>
  )
}
