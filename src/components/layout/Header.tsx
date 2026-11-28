'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronRight, Menu, Moon, Search, Send, Shuffle, Sun, X } from 'lucide-react'
import { LogoMark } from '@/components/brand/LogoMark'
import { TELEGRAM_URL } from '@/lib/site'

const navigation = [
  { href: '/quotes', label: 'Quotes' },
  { href: '/scholars', label: 'Scholars' },
  { href: '/categories', label: 'Topics' },
  { href: '/sources', label: 'Sources' },
  { href: '/translators', label: 'Translators' },
  { href: '/saved', label: 'Saved' },
]

export const OPEN_SEARCH_EVENT = 'gems:open-search'

export function isActivePath(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

export function Header() {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    const open = () => setSearchOpen(true)
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing = target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      if (!typing && !event.metaKey && !event.ctrlKey && !event.altKey && event.key === '/') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener(OPEN_SEARCH_EVENT, open)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener(OPEN_SEARCH_EVENT, open); window.removeEventListener('keydown', onKey) }
  }, [])

  if (pathname.startsWith('/admin')) return null

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand-link" aria-label="Gems of the Salaf home">
          <span className="brand-mark"><LogoMark /></span>
          <span className="brand-copy">
            <span className="brand-arabic" lang="ar" dir="rtl">جواهر السلف</span>
            <span className="brand-english">Gems of the Salaf</span>
          </span>
        </Link>

        <nav className="desktop-nav" aria-label="Primary navigation">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} aria-current={isActivePath(pathname, item.href) ? 'page' : undefined}>{item.label}</Link>
          ))}
        </nav>

        <div className="header-actions">
          <button type="button" className="icon-circle" onClick={() => setSearchOpen(true)} aria-label="Search the archive (press /)">
            <Search aria-hidden="true" />
          </button>
          <ThemeToggle />
          <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="telegram-button"><Send aria-hidden="true" /> Telegram</a>

          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger asChild>
              <button type="button" className="mobile-menu-trigger" aria-label="Open navigation menu"><Menu aria-hidden="true" /></button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="overlay" />
              <Dialog.Content className="mobile-nav-content" aria-describedby={undefined}>
                <div className="mobile-nav-header">
                  <Dialog.Title asChild><h2>Menu</h2></Dialog.Title>
                  <Dialog.Close asChild>
                    <button type="button" className="icon-circle" aria-label="Close navigation menu"><X aria-hidden="true" /></button>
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
                  <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="btn btn-dark"><Send aria-hidden="true" /> Get a gem daily on Telegram</a>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  )
}

function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="search-dialog" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Search the archive</Dialog.Title>
          <form
            action="/quotes"
            method="get"
            role="search"
            onSubmit={(event) => {
              event.preventDefault()
              const q = String(new FormData(event.currentTarget).get('q') ?? '').trim()
              onOpenChange(false)
              router.push(q ? `/quotes?q=${encodeURIComponent(q)}` : '/quotes')
            }}
          >
            <Search aria-hidden="true" />
            <label htmlFor="dialog-search" className="sr-only">Search words, scholars, books or topics</label>
            <input id="dialog-search" name="q" type="search" maxLength={200} autoFocus autoComplete="off" placeholder="Search words, scholars, books or topics…" />
            <button type="submit" className="btn btn-primary">Search</button>
          </form>
          <div className="search-dialog-hints">
            <Dialog.Close asChild><Link href="/random"><Shuffle aria-hidden="true" /> Random gem</Link></Dialog.Close>
            <Dialog.Close asChild><Link href="/categories">Browse topics</Link></Dialog.Close>
            <Dialog.Close asChild><Link href="/scholars">Browse scholars</Link></Dialog.Close>
            <span style={{ marginLeft: 'auto' }}>Press <kbd>/</kbd> anywhere to search</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null)

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const resolve = () => setDark(root.dataset.theme ? root.dataset.theme === 'dark' : media.matches)
    resolve()
    media.addEventListener('change', resolve)
    return () => media.removeEventListener('change', resolve)
  }, [])

  function toggle() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { window.localStorage.setItem('gems:theme', next) } catch { /* private mode */ }
    setDark(!dark)
  }

  return (
    <button type="button" className="icon-circle" onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </button>
  )
}
