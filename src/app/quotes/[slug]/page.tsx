import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, Hash, Languages, Shuffle, Tags, UserRound } from 'lucide-react'
import { Breadcrumbs } from '@/components/common/Breadcrumbs'
import { JsonLd } from '@/components/common/JsonLd'
import { QuoteActions } from '@/components/quotes/QuoteActions'
import { QuoteCard } from '@/components/quotes/QuoteCard'
import { KeyboardPager } from '@/components/quotes/KeyboardPager'
import { getAdjacentQuotes, getQuoteBySlug, getRelatedQuotes } from '@/data/cached'
import { absoluteUrl, truncateDescription } from '@/lib/site'
import { slugSchema } from '@/lib/validation'
import { formatRef } from '@/lib/quote-text'

// Pre-built on first visit and served as a static page; refreshed every 5 minutes or
// immediately when an editor publishes (admin actions call revalidatePath for the slug).
export const revalidate = 300
export async function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const parsed = slugSchema.safeParse((await params).slug)
  if (!parsed.success) return { title: 'Quote not found', robots: { index: false, follow: false } }
  const result = await getQuoteBySlug(parsed.data)
  if (!result.ok || !result.data) return { title: 'Quote not found', robots: { index: false, follow: false } }

  const quote = result.data
  const title = `Quote by ${quote.scholar.english_name}`
  const description = truncateDescription(quote.englishText)
  const path = `/quotes/${quote.slug}`
  // The per-quote opengraph-image file supplies the social image.
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, type: 'article' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default async function QuoteDetailPage({ params }: Props) {
  const parsed = slugSchema.safeParse((await params).slug)
  if (!parsed.success) notFound()
  const result = await getQuoteBySlug(parsed.data)
  // Throwing keeps the last good pre-built copy in place instead of caching an error page.
  if (!result.ok) throw new Error('Quote data unavailable')
  if (!result.data) notFound()
  const quote = result.data
  const [related, adjacent] = await Promise.all([getRelatedQuotes(quote, 4), getAdjacentQuotes(quote)])
  const canonicalUrl = absoluteUrl(`/quotes/${quote.slug}`)
  const externalReference = quote.externalReference && /^https?:\/\//i.test(quote.externalReference) ? quote.externalReference : null
  const sourceTitle = quote.source?.title ?? quote.book ?? null
  const citation = [quote.volume ? `vol. ${quote.volume}` : null, quote.page ? `p. ${quote.page}` : null, quote.chapter ? `ch. ${quote.chapter}` : null].filter(Boolean).join(', ')
  const edition = quote.edition ?? quote.source?.edition ?? null

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: `Quote by ${quote.scholar.english_name}`,
    url: canonicalUrl,
    description: truncateDescription(quote.englishText),
    datePublished: quote.publishedAt ?? undefined,
    dateModified: quote.updatedAt,
    mainEntity: { '@type': 'Quotation', text: quote.englishText, spokenByCharacter: quote.scholar.english_name },
  }

  return (
    <div className="page-shell">
      <JsonLd value={schema} />
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Sayings', href: '/quotes' }, { label: quote.scholar.english_name }]} />

      <article className="quote-detail">
        <h1 className="sr-only">Quote by {quote.scholar.english_name}</h1>
        {quote.arabicText ? <blockquote lang="ar" dir="rtl" className="detail-arabic">{quote.arabicText}</blockquote> : null}
        <blockquote className="detail-english">{quote.englishText}</blockquote>
        <p className="quote-byline">
          <Link href={`/scholars/${quote.scholar.slug}`}>{quote.scholar.english_name}</Link>
          {quote.scholar.death_year ? ` (d. ${quote.scholar.death_year})` : ''}
          {sourceTitle ? <span className="byline-source">{quote.source ? <Link href={`/sources/${quote.source.slug}`}>{sourceTitle}</Link> : <cite>{sourceTitle}</cite>}{citation ? `, ${citation}` : ''}</span> : null}
          {formatRef(quote.refNo) ? <span className="ref-no">{formatRef(quote.refNo)}</span> : null}
        </p>
        <QuoteActions
          quote={{ slug: quote.slug, arabicText: quote.arabicText, englishText: quote.englishText, scholarName: quote.scholar.english_name, scholarSlug: quote.scholar.slug, sourceTitle, refNo: quote.refNo }}
          canonicalUrl={canonicalUrl}
        />
      </article>

      {adjacent.ok ? <KeyboardPager newer={adjacent.data.newer ? `/quotes/${adjacent.data.newer.slug}` : undefined} older={adjacent.data.older ? `/quotes/${adjacent.data.older.slug}` : undefined} /> : null}
      {adjacent.ok ? (
        <nav className="quote-pager" aria-label="More quotes">
          {adjacent.data.newer ? (
            <Link href={`/quotes/${adjacent.data.newer.slug}`} rel="prev"><small><ArrowLeft aria-hidden="true" /> Newer</small><span>{adjacent.data.newer.scholarName}</span></Link>
          ) : <span />}
          <Link href="/random" className="pager-random"><small><Shuffle aria-hidden="true" /> Random</small></Link>
          {adjacent.data.older ? (
            <Link href={`/quotes/${adjacent.data.older.slug}`} rel="next" className="pager-next"><small>Older <ArrowRight aria-hidden="true" /></small><span>{adjacent.data.older.scholarName}</span></Link>
          ) : <span />}
        </nav>
      ) : null}

      <section className="metadata-panel" aria-labelledby="record-heading">
        <h2 id="record-heading">Reference</h2>
        <dl className="metadata-grid">
          {formatRef(quote.refNo) ? (
            <MetadataItem icon={<Hash />} label="Citation no.">
              <span>{formatRef(quote.refNo)}</span>
              <small>Short link: {absoluteUrl(`/gs/${quote.refNo}`).replace(/^https?:\/\//, '')}</small>
            </MetadataItem>
          ) : null}
          <MetadataItem icon={<UserRound />} label="Scholar">
            <Link href={`/scholars/${quote.scholar.slug}`}>{quote.scholar.english_name}</Link>
            {quote.scholar.arabic_name ? <small lang="ar" dir="rtl">{quote.scholar.arabic_name}</small> : null}
            {quote.scholar.death_year ? <small>d. {quote.scholar.death_year}</small> : null}
          </MetadataItem>
          {quote.source ? (
            <MetadataItem icon={<BookOpen />} label="Source">
              <Link href={`/sources/${quote.source.slug}`}>{quote.source.title}</Link>
              {quote.source.arabic_title ? <small lang="ar" dir="rtl">{quote.source.arabic_title}</small> : null}
              {quote.source.author ? <small>{quote.source.author}</small> : null}
              {citation || edition ? <small>{[citation, edition ? `Edition: ${edition}` : null].filter(Boolean).join(' · ')}</small> : null}
            </MetadataItem>
          ) : quote.book ? (
            <MetadataItem icon={<BookOpen />} label="Book"><span>{quote.book}</span>{citation ? <small>{citation}</small> : null}</MetadataItem>
          ) : null}
          {quote.translator ? (
            <MetadataItem icon={<Languages />} label="Translator"><Link href={`/translators/${quote.translator.slug}`}>{quote.translator.name}</Link></MetadataItem>
          ) : null}
          {externalReference ? (
            <MetadataItem icon={<ExternalLink />} label="Reference"><a href={externalReference} target="_blank" rel="noreferrer" className="text-link">Open reference <ExternalLink aria-hidden="true" /></a></MetadataItem>
          ) : null}
          {quote.categories.length || quote.tags.length ? (
            <MetadataItem icon={<Tags />} label="Topics" wide>
              <div className="chip-list">
                {quote.categories.map((category) => <Link key={category.id} href={`/categories/${category.slug}`} className="chip">{category.name}</Link>)}
                {quote.tags.map((tag) => <Link key={tag.id} href={`/quotes?tag=${encodeURIComponent(tag.slug)}`} className="chip">#{tag.name}</Link>)}
              </div>
            </MetadataItem>
          ) : null}
        </dl>
      </section>

      {related.ok && related.data.length ? (
        <section className="related-section" aria-labelledby="related-heading">
          <div className="section-heading"><div><span>Keep reading</span><h2 id="related-heading">Related sayings</h2></div></div>
          <div className="quote-list">{related.data.map((item) => <QuoteCard key={item.id} quote={item} compact />)}</div>
        </section>
      ) : null}
    </div>
  )
}

function MetadataItem({ icon, label, wide = false, children }: { icon?: React.ReactNode; label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? 'span-2' : undefined}>
      <dt>{icon}<span>{label}</span></dt>
      <dd>{children}</dd>
    </div>
  )
}
