'use client'

import { useEffect, useRef, useState } from 'react'
import { Bookmark, BookmarkCheck, ChevronDown, Copy, ImageDown, Languages, Link as LinkIcon, Share2 } from 'lucide-react'
import { toast } from '@/components/common/Toast'
import { writeClipboard } from '@/lib/clipboard'
import { quoteClipboardText, type CopyMode, type ShareableQuote } from '@/lib/quote-text'
import { renderQuoteImage, shareOrDownloadImage } from '@/lib/quote-image'
import { toggleSaved, useIsSaved } from '@/lib/saved'

const SCALE_KEY = 'gems:arabic-scale'
const SCALES = [0.85, 1, 1.15, 1.3, 1.45]

export function QuoteActions({ quote, canonicalUrl }: { quote: ShareableQuote; canonicalUrl: string }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [rendering, setRendering] = useState(false)
  const saved = useIsSaved(quote.slug)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    const onPointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup]')?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey) }
  }, [menuOpen])

  function announce(text: string, showToast = true) {
    setMessage(text)
    if (showToast) toast(text)
  }

  async function copy(kind: CopyMode | 'link') {
    setMenuOpen(false)
    try {
      await writeClipboard(kind === 'link' ? canonicalUrl : quoteClipboardText(quote, canonicalUrl, kind))
      announce({ both: 'Arabic and English copied', arabic: 'Arabic copied', english: 'English copied', link: 'Link copied' }[kind])
    } catch {
      announce('Copy failed. Select the text and copy it manually.')
    }
  }

  async function share() {
    const nativeShare = (navigator as unknown as { share?: (data: ShareData) => Promise<void> }).share
    if (nativeShare) {
      try {
        await nativeShare.call(navigator, { title: 'Gems of the Salaf', text: quoteClipboardText(quote, canonicalUrl).replace(`\n${canonicalUrl}`, ''), url: canonicalUrl })
        announce('Share sheet opened', false)
        return
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError') {
          announce('Sharing cancelled', false)
          return
        }
      }
    }
    try {
      await writeClipboard(canonicalUrl)
      announce(nativeShare ? 'Sharing failed; link copied instead' : 'Link copied')
    } catch {
      announce('Sharing is unavailable and the link could not be copied. Copy the page address manually.')
    }
  }

  async function saveImage() {
    setRendering(true)
    try {
      const blob = await renderQuoteImage(quote)
      const outcome = await shareOrDownloadImage(blob, `gems-of-the-salaf-${quote.slug}.png`)
      announce(outcome === 'shared' ? 'Image ready to share' : 'Image downloaded')
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) announce('The image could not be created')
    } finally {
      setRendering(false)
    }
  }

  function resize(direction: 1 | -1) {
    const root = document.documentElement
    const current = Number.parseFloat(getComputedStyle(root).getPropertyValue('--arabic-scale')) || 1
    const index = SCALES.reduce((best, value, i) => (Math.abs(value - current) < Math.abs(SCALES[best] - current) ? i : best), 1)
    const next = SCALES[Math.min(SCALES.length - 1, Math.max(0, index + direction))]
    root.style.setProperty('--arabic-scale', String(next))
    try { window.localStorage.setItem(SCALE_KEY, String(next)) } catch { /* private mode */ }
    announce(`Arabic text size ${Math.round(next * 100)}%`, false)
  }

  return (
    <div className="quote-actions" aria-label="Quote actions" role="group">
      <div className="menu-anchor" ref={menuRef}>
        <button type="button" className="btn" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <Copy aria-hidden="true" /> Copy <ChevronDown aria-hidden="true" />
        </button>
        {menuOpen ? (
          <div className="menu" role="menu" aria-label="Copy options">
            {quote.arabicText ? <button type="button" role="menuitem" onClick={() => copy('both')}><Languages aria-hidden="true" /> Copy Arabic &amp; English</button> : null}
            {quote.arabicText ? <button type="button" role="menuitem" onClick={() => copy('arabic')}><Copy aria-hidden="true" /> Copy Arabic</button> : null}
            <button type="button" role="menuitem" onClick={() => copy('english')}><Copy aria-hidden="true" /> Copy English</button>
            <button type="button" role="menuitem" onClick={() => copy('link')}><LinkIcon aria-hidden="true" /> Copy link</button>
          </div>
        ) : null}
      </div>
      <button type="button" className="btn btn-primary" onClick={share}><Share2 aria-hidden="true" /> Share</button>
      <button type="button" className="btn" aria-pressed={saved} onClick={() => announce(toggleSaved(quote) ? 'Saved to this device' : 'Removed from saved')}>
        {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />} {saved ? 'Saved' : 'Save'}
      </button>
      <button type="button" className="btn" onClick={saveImage} disabled={rendering} aria-label="Save as image">
        <ImageDown aria-hidden="true" /> {rendering ? 'Creating…' : 'Image'}
      </button>
      {quote.arabicText ? (
        <div className="text-size" role="group" aria-label="Arabic text size">
          <button type="button" onClick={() => resize(-1)} aria-label="Smaller Arabic text">A−</button>
          <button type="button" onClick={() => resize(1)} aria-label="Larger Arabic text">A+</button>
        </div>
      ) : null}
      <p className="sr-only" role="status" aria-live="polite">{message}</p>
    </div>
  )
}
