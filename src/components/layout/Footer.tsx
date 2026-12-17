'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogoMark } from '@/components/brand/LogoMark'
import { TELEGRAM_URL } from '@/lib/site'

/** One quiet line: the menu already lives in the header and the phone tab bar. */
export function Footer() {
  const pathname = usePathname()
  if (pathname.startsWith('/admin')) return null
  return (
    <footer className="site-footer">
      <div className="site-footer-row">
        <Link href="/" className="footer-mark" aria-label="Gems of the Salaf home" data-tip="Home page">
          <LogoMark />
          <span lang="ar" dir="rtl">جواهر السلف</span>
        </Link>
        <nav aria-label="Footer" className="footer-links">
          <Link href="/about" data-tip="How sayings are chosen, sourced and translated">About</Link>
          <Link href="/random" prefetch={false} data-tip="Open a saying picked at random">Random saying</Link>
          <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" data-tip="A new saying each morning on Telegram">Telegram</a>
        </nav>
        <p className="footer-note">© {new Date().getFullYear()} Gems of the Salaf. Every saying shows its source.</p>
      </div>
    </footer>
  )
}
