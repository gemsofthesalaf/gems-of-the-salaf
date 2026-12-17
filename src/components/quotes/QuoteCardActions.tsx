'use client'

import { useRef, useState } from 'react'
import { usePopover } from '@/lib/use-popover'
import { Bookmark, BookmarkCheck, Copy, ImageDown, MoreHorizontal, Share2 } from 'lucide-react'
import { toast } from '@/components/common/Toast'
import { writeClipboard } from '@/lib/clipboard'
import { quoteClipboardText, type ShareableQuote } from '@/lib/quote-text'
import { toggleSaved, useIsSaved } from '@/lib/saved'
import { opensUpward } from '@/lib/menu-position'
import { renderQuoteImage, shareOrDownloadImage } from '@/lib/quote-image'

/**
 * Copy / Save / Share for one saying.
 * "menu": a single ⋯ button per list row, so long lists stay calm.
 * "labeled": visible, named buttons for the featured saying on the home page.
 */
export function QuoteCardActions({ quote, url, variant = 'menu' }: { quote: ShareableQuote; url: string; variant?: 'menu' | 'labeled' }) {
  const saved = useIsSaved(quote.slug)
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const [rendering, setRendering] = useState(false)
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

  async function shareImage() {
    setRendering(true)
    try {
      const blob = await renderQuoteImage(quote)
      const outcome = await shareOrDownloadImage(blob, `gems-of-the-salaf-${quote.slug}.png`)
      toast(outcome === 'shared' ? 'Image ready to share' : 'Image downloaded')
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast('The image could not be created')
    } finally {
      setRendering(false)
    }
  }

  function save() {
    close()
    toast(toggleSaved(quote) ? 'Saved' : 'Removed from saved')
  }

  if (variant === 'labeled') {
    return (
      <div className="labeled-actions">
        <button type="button" className="btn btn-primary" onClick={share} data-tip="Send this saying with its source"><Share2 aria-hidden="true" /> Share</button>
        <button type="button" className="btn" onClick={save} aria-pressed={saved} data-tip={saved ? 'Remove from your saved sayings' : 'Keep this saying on this device'}>
          {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />} {saved ? 'Saved' : 'Save'}
        </button>
        <button type="button" className="btn" onClick={copy} data-tip="Copy the text, with who said it and where it is from"><Copy aria-hidden="true" /> Copy</button>
        <button type="button" className="btn" onClick={shareImage} disabled={rendering} data-tip="Make a picture of this saying to post or send"><ImageDown aria-hidden="true" /> {rendering ? 'Creating…' : 'Share as image'}</button>
      </div>
    )
  }

  return (
    <div className="menu-anchor row-menu" ref={ref}>
      <button type="button" className="btn btn-icon" aria-label="More actions" data-tip="Copy, save or share" aria-haspopup="menu" aria-expanded={open} onClick={(event) => { setUp(opensUpward(event.currentTarget)); setOpen((value) => !value) }}>
        <MoreHorizontal aria-hidden="true" />
      </button>
      {open ? (
        <div className={up ? 'menu menu-right menu-up' : 'menu menu-right'} role="menu" aria-label="Saying actions">
          <button type="button" role="menuitem" onClick={copy} data-tip="Copy the text, with who said it and where it is from"><Copy aria-hidden="true" /> Copy with source</button>
          <button type="button" role="menuitem" onClick={save} data-tip={saved ? 'Remove from your saved sayings' : 'Keep this saying on this device'}>{saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />} {saved ? 'Remove from saved' : 'Save'}</button>
          <button type="button" role="menuitem" onClick={share} data-tip="Send this saying with its source"><Share2 aria-hidden="true" /> Share</button>
        </div>
      ) : null}
    </div>
  )
}
