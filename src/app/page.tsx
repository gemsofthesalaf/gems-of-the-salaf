import Link from 'next/link'
import { ArrowRight, BookOpen, Languages, Search, Send, Shuffle, Users } from 'lucide-react'
import { QuoteCard } from '@/components/quotes/QuoteCard'
import { DataUnavailable, EmptyState } from '@/components/common/DataState'
import { getHomeData, getQuoteOfTheDay } from '@/data/cached'
import { TELEGRAM_URL } from '@/lib/site'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const dayKey = new Date().toISOString().slice(0, 10)
  const [result, daily] = await Promise.all([getHomeData(), getQuoteOfTheDay(dayKey)])
  const editorsPick = result.ok && result.data.featured?.featured ? result.data.featured : null
  const top = editorsPick ?? (daily.ok ? daily.data : null) ?? (result.ok ? result.data.featured : null)
  const latest = result.ok ? result.data.latest.filter((quote) => quote.id !== top?.id).slice(0, 3) : []

  return (
    <>
      <section className="home-hero">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <span className="hero-eyebrow">Arabic originals · English translations</span>
            <h1><span className="hero-arabic" lang="ar" dir="rtl">جواهر السلف</span><span className="hero-english">Gems of the Salaf</span></h1>
            <p>Sayings of the early generations, each with its Arabic text, an English translation, and the scholar and book it comes from.</p>
            <form action="/quotes" method="get" className="hero-search" role="search">
              <label htmlFor="home-search" className="sr-only">Search words, scholars, books or topics</label>
              <Search aria-hidden="true" />
              <input id="home-search" name="q" type="search" maxLength={200} placeholder="Search the archive…" />
              <button type="submit">Search</button>
            </form>
            <div className="hero-actions">
              <Link href="/quotes" className="btn btn-dark">Browse all quotes <ArrowRight aria-hidden="true" /></Link>
              <Link href="/random" className="btn"><Shuffle aria-hidden="true" /> Random gem</Link>
            </div>
          </div>
          {top ? (
            <div className="hero-quote">
              <span className="kicker">{editorsPick ? 'Featured' : 'Gem of the day'}</span>
              <QuoteCard quote={top} showFeatured={false} />
            </div>
          ) : null}
        </div>
      </section>

      {!result.ok ? (
        <section className="home-section"><DataUnavailable message={result.message} /></section>
      ) : (
        <>
          <section className="home-section" aria-labelledby="latest-heading">
            <div className="section-heading">
              <div><span>Recently added</span><h2 id="latest-heading">Latest quotes</h2></div>
              <Link href="/quotes" className="link-arrow">All quotes <ArrowRight aria-hidden="true" /></Link>
            </div>
            {latest.length ? (
              <div className="quote-grid">{latest.map((quote) => <QuoteCard key={quote.id} quote={quote} compact />)}</div>
            ) : top ? null : <EmptyState title="No quotes yet" description="Published quotes will appear here." />}
          </section>

          {result.data.categories.length ? (
            <section className="home-section" aria-labelledby="topics-heading">
              <div className="section-heading">
                <div><span>Read by theme</span><h2 id="topics-heading">Topics</h2></div>
                <Link href="/categories" className="link-arrow">All topics <ArrowRight aria-hidden="true" /></Link>
              </div>
              <div className="topic-grid">
                {result.data.categories.map((category) => (
                  <Link key={category.id} href={`/categories/${category.slug}`} className="topic-tile">
                    <span>
                      <strong>{category.name}</strong>
                      <small>{category.quoteCount.toLocaleString()} {category.quoteCount === 1 ? 'quote' : 'quotes'}</small>
                    </span>
                    {category.arabicName ? <span className="topic-arabic" lang="ar" dir="rtl">{category.arabicName}</span> : null}
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <section className="home-section" aria-labelledby="explore-heading">
            <div className="section-heading"><div><span>Explore</span><h2 id="explore-heading">Browse the archive</h2></div></div>
            <div className="explore-grid">
              <Link href="/scholars" className="explore-tile"><Users aria-hidden="true" /><strong>Scholars</strong><span>Every person quoted, with their sayings.</span></Link>
              <Link href="/sources" className="explore-tile"><BookOpen aria-hidden="true" /><strong>Sources</strong><span>The books each quote is taken from.</span></Link>
              <Link href="/translators" className="explore-tile"><Languages aria-hidden="true" /><strong>Translators</strong><span>Who rendered each quote into English.</span></Link>
            </div>
          </section>
        </>
      )}

      <section className="telegram-band" aria-labelledby="telegram-heading">
        <div>
          <h2 id="telegram-heading">A gem every day</h2>
          <p>Follow the Telegram channel for new quotes as they are added.</p>
        </div>
        <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="btn"><Send aria-hidden="true" /> Join on Telegram</a>
      </section>
    </>
  )
}
