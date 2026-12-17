import type { Metadata } from 'next'
import { shareMetadata } from '@/lib/site'
import Link from 'next/link'
import { ArrowRight, BookOpen, CheckCircle2, Languages, Send } from 'lucide-react'
import { Breadcrumbs } from '@/components/common/Breadcrumbs'
import { TELEGRAM_URL } from '@/lib/site'

export const metadata: Metadata = {
  title: 'About',
  description: 'What Gems of the Salaf is and how each saying is recorded.',
  alternates: { canonical: '/about' },
  ...shareMetadata('About Gems of the Salaf', 'What Gems of the Salaf is and how each saying is recorded.', '/about'),
}

export default function AboutPage() {
  return (
    <div className="page-shell prose-page">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'About' }]} />
      <header className="page-header">
        <h1>Gems of the Salaf</h1>
        <p>A searchable home for sayings of the early generations, so they can be found again, read in full and shared with their source.</p>
      </header>
      <ul className="about-points">
        <li><Languages aria-hidden="true" /><h2>Arabic and English together</h2><p>Every saying shows the original Arabic beside its English translation, and names the translator where known.</p></li>
        <li><BookOpen aria-hidden="true" /><h2>Linked to its source</h2><p>Each saying links to its scholar and the book it comes from, with volume and page when recorded.</p></li>
        <li><CheckCircle2 aria-hidden="true" /><h2>Nothing guessed</h2><p>Missing details are left blank rather than filled in. If a source is not recorded, none is shown.</p></li>
      </ul>
      <div className="button-row">
        <Link href="/quotes" className="btn btn-primary" data-tip="Browse and search every saying">Browse sayings <ArrowRight aria-hidden="true" /></Link>
        <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="btn" data-tip="A new saying each morning on Telegram"><Send aria-hidden="true" /> Telegram channel</a>
      </div>
    </div>
  )
}
