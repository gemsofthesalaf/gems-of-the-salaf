import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, BookOpen, CheckCircle2, Languages, Send } from 'lucide-react'
import { Breadcrumbs } from '@/components/common/Breadcrumbs'
import { TELEGRAM_URL } from '@/lib/site'

export const metadata: Metadata = {
  title: 'About',
  description: 'What Gems of the Salaf is and how each quote is recorded.',
  alternates: { canonical: '/about' },
  openGraph: { title: 'About Gems of the Salaf', description: 'What Gems of the Salaf is and how each quote is recorded.', url: '/about' },
}

export default function AboutPage() {
  return (
    <div className="page-shell prose-page">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'About' }]} />
      <header className="page-header">
        <span className="page-kicker">About</span>
        <h1>Gems of the Salaf</h1>
        <p>A searchable home for sayings of the early generations, so they can be found again, read in full and shared with their source.</p>
      </header>
      <ul className="about-points">
        <li><Languages aria-hidden="true" /><h2>Arabic and English together</h2><p>Every quote shows the original Arabic beside its English translation, and names the translator where known.</p></li>
        <li><BookOpen aria-hidden="true" /><h2>Linked to its source</h2><p>Each quote links to its scholar and the book it comes from, with volume and page when recorded.</p></li>
        <li><CheckCircle2 aria-hidden="true" /><h2>Nothing guessed</h2><p>Missing details are left blank rather than filled in. If a source is not recorded, none is shown.</p></li>
      </ul>
      <div className="button-row">
        <Link href="/quotes" className="btn btn-primary">Browse quotes <ArrowRight aria-hidden="true" /></Link>
        <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="btn"><Send aria-hidden="true" /> Telegram channel</a>
      </div>
    </div>
  )
}
