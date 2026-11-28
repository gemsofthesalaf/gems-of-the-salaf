import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'
import { QuoteCardActions } from '@/components/quotes/QuoteCardActions'
import { Highlight } from '@/components/quotes/Highlight'
import type { QuoteListItem } from '@/data/public'
import { absoluteUrl } from '@/lib/site'
import { cn } from '@/lib/utils'

export function QuoteCard({
  quote,
  compact = false,
  highlight,
  showFeatured = true,
}: {
  quote: QuoteListItem
  compact?: boolean
  highlight?: string
  showFeatured?: boolean
}) {
  const href = `/quotes/${quote.slug}`
  const sourceTitle = quote.source?.title ?? quote.book ?? null
  const meta = [quote.scholar.deathYear ? `d. ${quote.scholar.deathYear}` : null, sourceTitle].filter(Boolean).join(' · ')

  return (
    <article className={cn('quote-card', compact && 'is-compact')}>
      <header className="quote-card-header">
        <div className="quote-card-who">
          <Link href={`/scholars/${quote.scholar.slug}`} className="quote-scholar">{quote.scholar.name}</Link>
          {meta ? <span className="quote-meta">{meta}</span> : null}
        </div>
        {showFeatured && quote.featured ? <span className="featured-label"><Sparkles aria-hidden="true" /> Featured</span> : null}
      </header>

      <Link href={href} className="quote-card-body">
        {quote.arabicText ? (
          <p dir="rtl" lang="ar" className="quote-arabic"><Highlight text={quote.arabicText} query={highlight} /></p>
        ) : null}
        <p className="quote-english"><Highlight text={quote.englishText} query={highlight} /></p>
      </Link>

      <footer className="quote-card-footer">
        <div className="quote-card-controls">
          <QuoteCardActions
            quote={{ slug: quote.slug, arabicText: quote.arabicText, englishText: quote.englishText, scholarName: quote.scholar.name, scholarSlug: quote.scholar.slug, sourceTitle }}
            url={absoluteUrl(href)}
          />
          <Link href={href} className="link-arrow read-quote-link">Read <ArrowRight aria-hidden="true" /></Link>
        </div>
      </footer>
    </article>
  )
}
