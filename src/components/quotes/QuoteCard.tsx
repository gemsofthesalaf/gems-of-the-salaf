import Link from 'next/link'
import { QuoteCardActions } from '@/components/quotes/QuoteCardActions'
import { Highlight } from '@/components/quotes/Highlight'
import type { QuoteListItem } from '@/data/public'
import { absoluteUrl } from '@/lib/site'
import { cn } from '@/lib/utils'

/** One saying in a list: text first, then a conventional citation and quiet actions. */
export function QuoteCard({
  quote,
  compact = false,
  highlight,
}: {
  quote: QuoteListItem
  compact?: boolean
  highlight?: string
  showFeatured?: boolean
}) {
  const href = `/quotes/${quote.slug}`
  const sourceTitle = quote.source?.title ?? quote.book ?? null

  return (
    <article className={cn('quote-row', compact && 'is-compact')}>
      <Link href={href} className="quote-row-text">
        {quote.arabicText ? <p dir="rtl" lang="ar" className="quote-arabic"><Highlight text={quote.arabicText} query={highlight} /></p> : null}
        <p className="quote-english"><Highlight text={quote.englishText} query={highlight} /></p>
      </Link>
      <footer className="quote-row-foot">
        <Citation scholarName={quote.scholar.name} scholarSlug={quote.scholar.slug} deathYear={quote.scholar.deathYear} sourceTitle={sourceTitle} />
        <div className="quote-row-actions">
          <QuoteCardActions
            quote={{ slug: quote.slug, arabicText: quote.arabicText, englishText: quote.englishText, scholarName: quote.scholar.name, scholarSlug: quote.scholar.slug, sourceTitle }}
            url={absoluteUrl(href)}
          />
        </div>
      </footer>
    </article>
  )
}

export function Citation({ scholarName, scholarSlug, deathYear, sourceTitle }: { scholarName: string; scholarSlug?: string; deathYear?: string | null; sourceTitle?: string | null }) {
  return (
    <p className="citation">
      {scholarSlug ? <Link href={`/scholars/${scholarSlug}`}>{scholarName}</Link> : <span>{scholarName}</span>}
      {deathYear ? ` (d. ${deathYear})` : ''}
      {sourceTitle ? <>, <cite>{sourceTitle}</cite></> : null}
    </p>
  )
}
