'use client'

import { useEffect, useRef, useState } from 'react'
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

  useEffect(() => {
    if (!open) return
    ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    const onPointer = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false) }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey) }
  }, [open])

  async function copy() {
    setOpen(false)
    try {
      await writeClipboard(quoteClipboardText(quote, url))
      toast('Copied with source')
    } catch {
      toast('Could not copy. Select the text instead.')
    }
  }

  async function share() {
    setOpen(false)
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

  function save() {
    setOpen(false)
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
