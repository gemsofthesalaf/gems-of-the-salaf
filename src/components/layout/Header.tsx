'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronRight, Menu, Search, Send, X } from 'lucide-react'
import { DisplaySettings } from '@/components/layout/DisplaySettings'
import { SearchPanel } from '@/components/layout/SearchPanel'
import { LogoMark } from '@/components/brand/LogoMark'
import { TELEGRAM_URL } from '@/lib/site'

const navigation = [
  { href: '/quotes', label: 'Sayings', tip: 'Browse and search every saying' },
  { href: '/scholars', label: 'Scholars', tip: 'The Salaf, with their sayings' },
  { href: '/categories', label: 'Topics', tip: 'Sayings grouped by subject' },
  { href: '/sources', label: 'Books', tip: 'The books the sayings come from' },
  { href: '/translators', label: 'Translators', tip: 'Who translated the sayings into English' },
  { href: '/saved', label: 'Saved', tip: 'Sayings you saved on this device' },
]

export const OPEN_SEARCH_EVENT = 'gems:open-search'

export function isActivePath(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

export function Header() {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  // On the home page the header sits transparently over the night sky until you scroll.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Remember what opened search so focus can go back there when it closes (keyboard and screen-reader users).
  const searchOpener = useRef<HTMLElement | null>(null)
  const [initialQuery, setInitialQuery] = useState('')
  const openSearch = useCallback((initial = '') => {
    const focused = document.activeElement
    searchOpener.current = focused instanceof HTMLElement && focused !== document.body ? focused : null
    setInitialQuery(initial)
    setSearchOpen(true)
  }, [])

  useEffect(() => {
    const open = (event: Event) => openSearch(event instanceof CustomEvent && typeof event.detail === 'string' ? event.detail : '')
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      if (!typing && !event.metaKey && !event.ctrlKey && !event.altKey && event.key === '/') {
        event.preventDefault()
        openSearch()
      }
    }
    window.addEventListener(OPEN_SEARCH_EVENT, open)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener(OPEN_SEARCH_EVENT, open); window.removeEventListener('keydown', onKey) }
  }, [openSearch])

  if (pathname.startsWith('/admin')) return null

  return (
    <header className={pathname === '/' && !scrolled ? 'site-header is-over-night' : 'site-header'}>
      <div className="site-header-inner">
        <Link href="/" className="brand-link" aria-label="Gems of the Salaf home" data-tip="Home page">
          <span className="brand-mark"><LogoMark /></span>
          <span className="brand-copy">
            <span className="brand-arabic" lang="ar" dir="rtl">جواهر السلف</span>
            <span className="brand-english">Gems of the Salaf</span>
          </span>
        </Link>

        <nav className="desktop-nav" aria-label="Primary navigation">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} data-tip={item.tip} aria-current={isActivePath(pathname, item.href) ? 'page' : undefined}>{item.label}</Link>
          ))}
        </nav>

        <div className="header-actions">
          <button type="button" className="icon-circle header-search" onClick={() => openSearch()} aria-label="Search the archive (press /)" data-tip="Search sayings, scholars and books (press /)">
            <Search aria-hidden="true" />
          </button>
          <DisplaySettings />

          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger asChild>
              <button type="button" className="mobile-menu-trigger" aria-label="Open navigation menu" data-tip="Menu"><Menu aria-hidden="true" /></button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="mobile-nav-content" aria-describedby={undefined}>
                <div className="mobile-nav-header">
                  <Dialog.Title asChild><h2>Menu</h2></Dialog.Title>
                  <Dialog.Close asChild>
                    <button type="button" className="icon-circle" aria-label="Close navigation menu" data-tip="Close menu"><X aria-hidden="true" /></button>
                  </Dialog.Close>
                </div>
                <nav aria-label="Mobile navigation" className="mobile-nav-links">
                  {[{ href: '/', label: 'Home' }, ...navigation, { href: '/about', label: 'About' }].map((item) => (
                    <Dialog.Close asChild key={item.href}>
                      <Link href={item.href} aria-current={isActivePath(pathname, item.href) ? 'page' : undefined}>
                        {item.label} <ChevronRight aria-hidden="true" />
                      </Link>
                    </Dialog.Close>
                  ))}
                </nav>
                <div className="mobile-nav-footer">
                  <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="btn btn-dark" data-tip="A new saying each morning on Telegram"><Send aria-hidden="true" /> Follow on Telegram</a>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
      <SearchPanel open={searchOpen} onOpenChange={setSearchOpen} initialQuery={initialQuery} returnFocus={searchOpener} />
    </header>
  )
}
