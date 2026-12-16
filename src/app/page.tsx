import Link from 'next/link'
import { Search, Send } from 'lucide-react'
import { QuoteCard, Citation } from '@/components/quotes/QuoteCard'
import { QuoteCardActions } from '@/components/quotes/QuoteCardActions'
import { EmptyState } from '@/components/common/DataState'
import { getHomeData, getQuoteOfTheDay } from '@/data/cached'
import { absoluteUrl, TELEGRAM_URL } from '@/lib/site'

// Static home page, rebuilt at most every 10 minutes (the daily saying changes once a day).
export const revalidate = 600

export default async function HomePage() {
  const dayKey = new Date().toISOString().slice(0, 10)
  const [result, daily] = await Promise.all([getHomeData(), getQuoteOfTheDay(dayKey)])
  // Throwing keeps the last good pre-built home page instead of caching an error state.
  if (!result.ok) throw new Error('Home data unavailable')
  const editorsPick = result.ok && result.data.featured?.featured ? result.data.featured : null
  const top = editorsPick ?? (daily.ok ? daily.data : null) ?? (result.ok ? result.data.featured : null)
  const latest = result.ok ? result.data.latest.filter((quote) => quote.id !== top?.id).slice(0, 5) : []
  const topics = result.ok ? result.data.categories : []
  const sourceTitle = top ? top.source?.title ?? top.book ?? null : null

  return (
    <>
      <section className="home-intro" aria-labelledby="home-title">
        <h1 id="home-title" className="home-title"><span className="ar" lang="ar" dir="rtl">جواهر السلف</span><span className="en">Gems of the Salaf</span></h1>
        <p className="home-lede">Sayings of the early Muslims in Arabic and English, each with its scholar and source.</p>
        <form action="/quotes" method="get" role="search" className="search-field-lg">
          <label htmlFor="home-search" className="sr-only">Search sayings</label>
          <Search aria-hidden="true" />
          <input id="home-search" name="q" type="search" maxLength={200} placeholder="Search a word, scholar or book" autoComplete="off" />
          <button type="submit">Search</button>
        </form>
        {topics.length ? (
          <p className="home-popular">
            <span>Topics:</span>
            {topics.slice(0, 5).map((topic) => <Link key={topic.id} href={`/categories/${topic.slug}`}>{topic.name}</Link>)}
          </p>
        ) : null}
      </section>

      {(
        <div className="home-band">
          <div className="home-section home-columns">
            <div>
              {top ? (
                <section className="reading" aria-labelledby="today-heading">
                  <h2 id="today-heading" className="reading-label">{editorsPick ? 'Featured saying' : "Today's saying"}</h2>
                  <Link href={`/quotes/${top.slug}`}>
                    {top.arabicText ? <p className="reading-arabic" lang="ar" dir="rtl">{top.arabicText}</p> : null}
                    <p className="reading-english">{top.englishText}</p>
                  </Link>
                  <div className="reading-foot">
                    <Citation scholarName={top.scholar.name} scholarSlug={top.scholar.slug} deathYear={top.scholar.deathYear} sourceTitle={sourceTitle} refNo={top.refNo} />
                    <div className="quote-row-actions">
                      <QuoteCardActions quote={{ slug: top.slug, arabicText: top.arabicText, englishText: top.englishText, scholarName: top.scholar.name, scholarSlug: top.scholar.slug, sourceTitle, refNo: top.refNo }} url={absoluteUrl(`/quotes/${top.slug}`)} />
                    </div>
                  </div>
                </section>
              ) : null}

              <section aria-labelledby="latest-heading" className={top ? 'home-latest' : undefined}>
                <div className="section-head">
                  <h2 id="latest-heading">Recently added</h2>
                  <Link href="/quotes" className="text-link">All sayings</Link>
                </div>
                {latest.length ? (
                  <div className="quote-list">{latest.map((quote) => <QuoteCard key={quote.id} quote={quote} compact />)}</div>
                ) : top ? null : <EmptyState title="No sayings yet" description="Published sayings will appear here." />}
              </section>
            </div>

            {topics.length ? (
              <aside aria-labelledby="topics-heading">
                <div className="section-head">
                  <h2 id="topics-heading">Topics</h2>
                  <Link href="/categories" className="text-link">All topics</Link>
                </div>
                <ul className="topic-index">
                  {topics.map((topic) => (
                    <li key={topic.id}>
                      <Link href={`/categories/${topic.slug}`}>
                        <span className="ti-name">{topic.name}</span>
                        {topic.arabicName ? <span className="ti-ar" lang="ar" dir="rtl">{topic.arabicName}</span> : null}
                        <span className="ti-count">{topic.quoteCount.toLocaleString()}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </aside>
            ) : null}
          </div>
        </div>
      )}

      <p className="telegram-line">
        <Send aria-hidden="true" /> New sayings are posted daily on <a href={TELEGRAM_URL} target="_blank" rel="noreferrer">our Telegram channel</a>.
      </p>
    </>
  )
}
