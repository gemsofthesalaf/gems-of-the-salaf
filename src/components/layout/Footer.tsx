'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import { LogoMark } from '@/components/brand/LogoMark'
import { TELEGRAM_URL } from '@/lib/site'

const libraryLinks = [
  ['All quotes', '/quotes'],
  ['Scholars', '/scholars'],
  ['Topics', '/categories'],
  ['Sources', '/sources'],
  ['Translators', '/translators'],
] as const

export function Footer() {
  const pathname = usePathname()
  if (pathname.startsWith('/admin')) return null
  return (
    <footer className="site-footer">
      <div className="site-footer-grid">
        <div className="footer-brand">
          <div className="footer-brand-row">
            <LogoMark />
            <div>
              <p className="font-arabic" dir="rtl" lang="ar">جواهر السلف</p>
              <p className="font-serif">Gems of the Salaf</p>
            </div>
          </div>
          <p>Sayings of the Salaf in the original Arabic with English translations, each linked to its scholar and source.</p>
        </div>
        <div>
          <h2>Archive</h2>
          <ul>{libraryLinks.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
        </div>
        <div>
          <h2>Project</h2>
          <ul>
            <li><Link href="/about">About</Link></li>
            <li><Link href="/saved">Saved quotes</Link></li>
            <li><Link href="/random">Random gem</Link></li>
            <li><a href={TELEGRAM_URL} target="_blank" rel="noreferrer">Telegram <ExternalLink aria-hidden="true" /></a></li>
          </ul>
        </div>
      </div>
      <div className="site-footer-bottom">
        <p>© {new Date().getFullYear()} Gems of the Salaf</p>
        <p>Source details are shown only when they have been recorded.</p>
      </div>
    </footer>
  )
}
