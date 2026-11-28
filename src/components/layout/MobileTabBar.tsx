'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bookmark, Home, Library, Search } from 'lucide-react'
import { isActivePath, OPEN_SEARCH_EVENT } from '@/components/layout/Header'

/** Thumb-reachable navigation shown on phones only (see .tab-bar in globals.css). */
export function MobileTabBar() {
  const pathname = usePathname()
  if (pathname.startsWith('/admin')) return null
  const current = (href: string) => (isActivePath(pathname, href) ? 'page' : undefined)

  return (
    <nav className="tab-bar" aria-label="Quick navigation">
      <Link href="/" aria-current={current('/')}><Home aria-hidden="true" />Home</Link>
      <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}><Search aria-hidden="true" />Search</button>
      <Link href="/categories" aria-current={current('/categories')}><Library aria-hidden="true" />Topics</Link>
      <Link href="/saved" aria-current={current('/saved')}><Bookmark aria-hidden="true" />Saved</Link>
    </nav>
  )
}
