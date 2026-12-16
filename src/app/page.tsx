import Link from 'next/link'
import { Search, Send } from 'lucide-react'
import { QuoteCard, Citation } from '@/components/quotes/QuoteCard'
import { QuoteCardActions } from '@/components/quotes/QuoteCardActions'
import { Ornament } from '@/components/brand/LogoMark'
import { getHomeData, getQuoteOfTheDay } from '@/data/cached'
import { absoluteUrl, TELEGRAM_URL } from '@/lib/site'

// Static home page, rebuilt at most every 10 minutes (the daily saying changes once a day).
export const revalidate = 600

export default async function HomePage() {
  const dayKey = new Date().toISOString().slice(0, 10)
  const [result, daily] = await Promise.all([getHomeData(), getQuoteOfTheDay(dayKey)])
  // Throwing keeps the last good pre-built home page instead of caching an error state.
  if (!result.ok) throw new Error('Home data unavailable')
  const editorsPick = result.data.featured?.featured ? result.data.featured : null
  const top = editorsPick ?? (daily.ok ? daily.data : null) ?? result.data.featured
  const latest = result.data.latest.filter((quote) => quote.id !== top?.id).slice(0, 3)
  const topics = result.data.categories
  const sourceTitle = top ? top.source?.title ?? top.book ?? null : null

  return (
    <>
      {/* First screen: what this is, one saying, one action. */}
      <section className="welcome" aria-labelledby="home-title">
        <h1 id="home-title" className="welcome-title">
          <span className="ar" lang="ar" dir="rtl">جواهر السلف</span>
          <span className="en">Gems of the Salaf</span>
        </h1>
        <p className="welcome-lede">Sayings of the early generations of Islam, in Arabic with English translation, each with its source.</p>
        <form action="/quotes" method="get" role="search" className="search-field-lg welcome-search">
          <label htmlFor="home-search" className="sr-only">Search sayings</label>
          <Search aria-hidden="true" />
          <input id="home-search" name="q" type="search" maxLength={200} placeholder="Search a word, scholar or book" autoComplete="off" />
          <button type="submit">Search</button>
        </form>
      </section>

      {top ? (
        <section className="today" aria-labelledby="today-heading">
          <Ornament />
          <h2 id="today-heading" className="today-label">{editorsPick ? 'Featured saying' : "Today's saying"}</h2>
          <Link href={`/quotes/${top.slug}`} className="today-text">
            {top.arabicText ? <p className="today-arabic" lang="ar" dir="rtl">{top.arabicText}</p> : null}
            <p className="today-english">{top.englishText}</p>
          </Link>
          <Citation scholarName={top.scholar.name} scholarSlug={top.scholar.slug} deathYear={top.scholar.deathYear} sourceTitle={sourceTitle} refNo={top.refNo} />
          <QuoteCardActions
            variant="labeled"
            quote={{ slug: top.slug, arabicText: top.arabicText, englishText: top.englishText, scholarName: top.scholar.name, scholarSlug: top.scholar.slug, sourceTitle, refNo: top.refNo }}
            url={absoluteUrl(`/quotes/${top.slug}`)}
          />
        </section>
      ) : null}

      {topics.length ? (
        <section className="home-section" aria-labelledby="topics-heading">
          <div className="section-head">
            <h2 id="topics-heading">Explore by topic</h2>
            <Link href="/categories" className="text-link">All topics</Link>
          </div>
          <ul className="topic-tiles">
            {topics.slice(0, 9).map((topic) => (
              <li key={topic.id}>
                <Link href={`/categories/${topic.slug}`}>
                  <span className="tt-name">{topic.name}</span>
                  {topic.arabicName ? <span className="tt-ar" lang="ar" dir="rtl">{topic.arabicName}</span> : null}
                  <span className="tt-count">{topic.quoteCount.toLocaleString()} {topic.quoteCount === 1 ? 'saying' : 'sayings'}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {latest.length ? (
        <section className="home-section home-narrow" aria-labelledby="latest-heading">
          <div className="section-head">
            <h2 id="latest-heading">Recently added</h2>
            <Link href="/quotes" className="text-link">All sayings</Link>
          </div>
          <div className="quote-list">{latest.map((quote) => <QuoteCard key={quote.id} quote={quote} compact />)}</div>
        </section>
      ) : null}

      <p className="telegram-line">
        <Send aria-hidden="true" /><span>A new saying every day on <a href={TELEGRAM_URL} target="_blank" rel="noreferrer">our Telegram channel</a>.</span>
      </p>
    </>
  )
}
