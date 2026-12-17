import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, Hash, Languages, Shuffle, Tags } from 'lucide-react'
import { Monogram } from '@/components/brand/Monogram'
import { getSearchIndex } from '@/data/search'
import { JsonLd } from '@/components/common/JsonLd'
import { QuoteActions } from '@/components/quotes/QuoteActions'
import { QuoteCard } from '@/components/quotes/QuoteCard'
import { KeyboardPager } from '@/components/quotes/KeyboardPager'
import { getAdjacentQuotes, getQuoteBySlug, getRelatedQuotes, resolveOldQuoteSlug } from '@/data/cached'
import { absoluteUrl, openingWords, shareMetadata, truncateDescription } from '@/lib/site'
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
  if (!parsed.success) return { title: 'Saying not found', robots: { index: false, follow: false } }
  const result = await getQuoteBySlug(parsed.data)
  if (!result.ok || !result.data) return { title: 'Saying not found', robots: { index: false, follow: false } }

  const quote = result.data
  // Unique per saying: its opening words, then who said it (a scholar can have hundreds of sayings).
  const title = `${openingWords(quote.englishText, 60)} | ${quote.scholar.english_name}`
  const description = truncateDescription(quote.englishText)
  const path = `/quotes/${quote.slug}`
  // The per-quote opengraph-image file supplies the social image.
  return {
    title,
    description,
    alternates: { canonical: path },
    ...shareMetadata(title, description, path, { type: 'article', ownImage: true }),
  }
}

export default async function QuoteDetailPage({ params }: Props) {
  const parsed = slugSchema.safeParse((await params).slug)
  if (!parsed.success) notFound()
  const result = await getQuoteBySlug(parsed.data)
  // Throwing keeps the last good pre-built copy in place instead of caching an error page.
  if (!result.ok) throw new Error('Quote data unavailable')
  if (!result.data) {
    // A renamed saying: send old links to its current address.
    const moved = await resolveOldQuoteSlug(parsed.data)
    if (moved.ok && moved.data) permanentRedirect(`/quotes/${moved.data}`)
    notFound()
  }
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
    name: `A saying of ${quote.scholar.english_name}`,
    url: canonicalUrl,
    description: truncateDescription(quote.englishText),
    datePublished: quote.publishedAt ?? undefined,
    dateModified: quote.updatedAt,
    mainEntity: { '@type': 'Quotation', text: quote.englishText, spokenByCharacter: quote.scholar.english_name },
  }

  // Snippets for "Up next" and the scholar's saying count come from the cached search index.
  const index = await getSearchIndex()
  const firstWords = (text: string, count: number) => { const words = text.trim().split(/\s+/); return words.slice(0, count).join(' ') + (words.length > count ? '…' : '') }
  const snippet = (slug: string) => { const doc = index?.docs.find((item) => item.slug === slug); return doc ? firstWords(doc.en, 14) : '' }
  const arabicSnippet = (slug: string) => { const doc = index?.docs.find((item) => item.slug === slug); return doc?.ar ? firstWords(doc.ar, 10) : '' }
  const scholarCount = index ? index.docs.filter((doc) => doc.scholarSlug === quote.scholar.slug).length : null
  const ref = formatRef(quote.refNo)
  const next = adjacent.ok ? adjacent.data.older : null
  const previous = adjacent.ok ? adjacent.data.newer : null

  return (
    <div className="reading-page">
      <JsonLd value={schema} />
      <header className="saying-head">
        <Link href={`/scholars/${quote.scholar.slug}`} className="saying-author">
          <Monogram arabicName={quote.scholar.arabic_name} name={quote.scholar.english_name} />
          <span>
            <span className="saying-author-name">{quote.scholar.english_name}</span>
            {quote.scholar.death_year ? <span className="saying-author-meta">Died {quote.scholar.death_year}</span> : null}
          </span>
        </Link>
        <h1 className="saying-title">A saying of {quote.scholar.english_name}</h1>
      </header>

      <div className="reading-grid">
        <article className="reading-main" aria-label="The saying">
          {quote.arabicText ? <blockquote lang="ar" dir="rtl" className="detail-arabic">{quote.arabicText}</blockquote> : null}
          <blockquote className="detail-english">{quote.englishText}</blockquote>
          <p className="quote-byline">
            <Link href={`/scholars/${quote.scholar.slug}`}>{quote.scholar.english_name}</Link>
            {sourceTitle ? <span className="byline-source">{quote.source ? <Link href={`/sources/${quote.source.slug}`}>{sourceTitle}</Link> : <cite>{sourceTitle}</cite>}{citation ? `, ${citation}` : ''}</span> : null}
            {ref ? <span className="ref-no">{ref}</span> : null}
          </p>
          <QuoteActions
            quote={{ slug: quote.slug, arabicText: quote.arabicText, englishText: quote.englishText, scholarName: quote.scholar.english_name, scholarSlug: quote.scholar.slug, sourceTitle, refNo: quote.refNo }}
            canonicalUrl={canonicalUrl}
          />

          {adjacent.ok ? <KeyboardPager newer={previous ? `/quotes/${previous.slug}` : undefined} older={next ? `/quotes/${next.slug}` : undefined} /> : null}
          {next || previous ? (
            <nav className="up-next" aria-label="More sayings">
              {next ? (
                <Link href={`/quotes/${next.slug}`} className="up-next-card" rel="next" data-tip="The next saying">
                  <span className="up-next-label">Up next <ArrowRight aria-hidden="true" /></span>
                  {arabicSnippet(next.slug) ? <span className="up-next-ar" lang="ar" dir="rtl">{arabicSnippet(next.slug)}</span> : null}
                  <span className="up-next-text">{snippet(next.slug)}</span>
                  <span className="up-next-by">{next.scholarName}</span>
                </Link>
              ) : null}
              <div className="up-next-minor">
                {previous ? <Link href={`/quotes/${previous.slug}`} rel="prev" data-tip="The saying before this one"><ArrowLeft aria-hidden="true" /> Previous</Link> : <span />}
                <Link href="/random" prefetch={false} data-tip="Open a saying picked at random"><Shuffle aria-hidden="true" /> Random saying</Link>
              </div>
            </nav>
          ) : null}
        </article>

        <aside className="knowledge-panel" aria-labelledby="record-heading">
          <h2 id="record-heading" className="sr-only">Reference</h2>
          <Link href={`/scholars/${quote.scholar.slug}`} className="kp-scholar">
            <Monogram arabicName={quote.scholar.arabic_name} name={quote.scholar.english_name} size="lg" />
            <span className="kp-scholar-text">
              <span className="kp-name">{quote.scholar.english_name}</span>
              {quote.scholar.arabic_name ? <span className="kp-ar" lang="ar" dir="rtl">{quote.scholar.arabic_name}</span> : null}
              {quote.scholar.death_year ? <span className="kp-meta">Died {quote.scholar.death_year}</span> : null}
            </span>
          </Link>
          {scholarCount ? <Link href={`/scholars/${quote.scholar.slug}`} className="kp-more">All {scholarCount} {scholarCount === 1 ? 'saying' : 'sayings'} <ArrowRight aria-hidden="true" /></Link> : null}
          <dl className="kp-list">
            {quote.source ? (
              <div>
                <dt><BookOpen aria-hidden="true" /> Book</dt>
                <dd>
                  <Link href={`/sources/${quote.source.slug}`}>{quote.source.title}</Link>
                  {quote.source.arabic_title ? <span lang="ar" dir="rtl" className="kp-ar-small">{quote.source.arabic_title}</span> : null}
                  {quote.source.author ? <span>{quote.source.author}</span> : null}
                  {citation || edition ? <span>{[citation, edition ? `${edition}` : null].filter(Boolean).join(', ')}</span> : null}
                </dd>
              </div>
            ) : quote.book ? (
              <div><dt><BookOpen aria-hidden="true" /> Book</dt><dd><span className="kp-strong">{quote.book}</span>{citation ? <span>{citation}</span> : null}</dd></div>
            ) : null}
            {quote.translator ? (
              <div><dt><Languages aria-hidden="true" /> Translated by</dt><dd><Link href={`/translators/${quote.translator.slug}`}>{quote.translator.name}</Link></dd></div>
            ) : null}
            {quote.categories.length || quote.tags.length ? (
              <div>
                <dt><Tags aria-hidden="true" /> Topics</dt>
                <dd className="chip-list">
                  {quote.categories.map((category) => <Link key={category.id} href={`/categories/${category.slug}`} className="chip">{category.name}</Link>)}
                  {quote.tags.map((tag) => <Link key={tag.id} href={`/quotes?tag=${encodeURIComponent(tag.slug)}`} className="chip">#{tag.name}</Link>)}
                </dd>
              </div>
            ) : null}
            {ref ? (
              <div><dt><Hash aria-hidden="true" /> Citation no.</dt><dd><span className="kp-strong">{ref}</span><span>{absoluteUrl(`/gs/${quote.refNo}`).replace(/^https?:\/\//, '')}</span></dd></div>
            ) : null}
            {externalReference ? (
              <div><dt><ExternalLink aria-hidden="true" /> Reference</dt><dd><a href={externalReference} target="_blank" rel="noreferrer" data-tip="Opens the original reference in a new tab">Open reference</a></dd></div>
            ) : null}
          </dl>
        </aside>
      </div>

      {related.ok && related.data.length ? (
        <section className="related-section" aria-labelledby="related-heading">
          <h2 id="related-heading" className="v4-h2 related-title">More like this</h2>
          <div className="quote-list">{related.data.map((item) => <QuoteCard key={item.id} quote={item} compact />)}</div>
        </section>
      ) : null}
    </div>
  )
}
