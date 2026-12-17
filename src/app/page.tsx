import Link from 'next/link'
import { Send } from 'lucide-react'
import { Citation } from '@/components/quotes/QuoteCard'
import { QuoteCardActions } from '@/components/quotes/QuoteCardActions'
import { ArchEdge } from '@/components/home/StarField'
import { HomeSearch } from '@/components/home/HomeSearch'
import { getHomeData, getQuoteOfTheDay } from '@/data/cached'
import { formatRef } from '@/lib/quote-text'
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
  const topics = result.data.categories
  const sourceTitle = top ? top.source?.title ?? top.book ?? null : null
  const ref = top ? formatRef(top.refNo) : null
  // The phone shows the saying of the day, so it changes every day even when an editor's pick is featured above.
  const phone = (daily.ok ? daily.data : null) ?? top
  const phoneRef = phone ? formatRef(phone.refNo) : null
  const examples = [topics[0]?.name, top?.scholar.name, ref].filter((value): value is string => Boolean(value))

  return (
    <div className="v4">
      {/* 1. Night: what this is, in one breath, and one action. */}
      <section className="v4-hero" aria-labelledby="home-title">
        <div className="v4-hero-inner">
          <h1 id="home-title" className="v4-title">
            <span className="v4-title-ar" lang="ar" dir="rtl">جواهر السلف</span>
            <span className="v4-title-en">Gems of the Salaf</span>
          </h1>
          <p className="v4-lede">The words of the first generations of Islam, in Arabic and English, each with its source.</p>
          <HomeSearch examples={examples} />
        </div>
        <ArchEdge />
      </section>

      {/* 2. Paper: one saying, set like a page. */}
      {top ? (
        <section className="v4-today" aria-labelledby="today-heading">
          <h2 id="today-heading" className="v4-kicker">{editorsPick ? 'Featured saying' : "Today's saying"}</h2>
          <Link href={`/quotes/${top.slug}`} className="v4-today-text">
            {top.arabicText ? <p className="v4-today-ar" lang="ar" dir="rtl">{top.arabicText}</p> : null}
            <p className="v4-today-en">{top.englishText}</p>
          </Link>
          <Citation scholarName={top.scholar.name} scholarSlug={top.scholar.slug} deathYear={top.scholar.deathYear} sourceTitle={sourceTitle} refNo={top.refNo} />
          <QuoteCardActions
            variant="labeled"
            quote={{ slug: top.slug, arabicText: top.arabicText, englishText: top.englishText, scholarName: top.scholar.name, scholarSlug: top.scholar.slug, sourceTitle, refNo: top.refNo }}
            url={absoluteUrl(`/quotes/${top.slug}`)}
          />
        </section>
      ) : null}

      {/* 3. Trust: show what every entry contains. */}
      {top ? (
        <section className="v4-band v4-anatomy" aria-labelledby="anatomy-heading">
          <div className="v4-wrap v4-anatomy-grid">
            <div>
              <h2 id="anatomy-heading" className="v4-h2">Every saying,<br />with its source.</h2>
              <p className="v4-sub">Nothing is quoted without saying who said it and where it is written. Missing details are left blank, never guessed.</p>
            </div>
            <figure className="v4-specimen" aria-label="How a saying is recorded">
              <div className="v4-specimen-card">
                {top.arabicText ? <p className="v4-spec-ar" lang="ar" dir="rtl"><span className="v4-pin" aria-hidden="true">1</span>{firstWords(top.arabicText, 9)}</p> : null}
                <p className="v4-spec-en"><span className="v4-pin" aria-hidden="true">2</span>{firstWords(top.englishText, 16)}</p>
                <p className="v4-spec-cite">
                  <span><span className="v4-pin" aria-hidden="true">3</span>{top.scholar.name}{top.scholar.deathYear ? ` (d. ${top.scholar.deathYear})` : ''}</span>
                  {sourceTitle ? <span><span className="v4-pin" aria-hidden="true">4</span><cite>{sourceTitle}</cite></span> : null}
                  {ref ? <span><span className="v4-pin" aria-hidden="true">5</span>{ref}</span> : null}
                </p>
              </div>
              <ol className="v4-legend">
                <li><span><strong>The original Arabic</strong>, exactly as recorded.</span></li>
                <li><span><strong>An English translation</strong>, with the translator named where known.</span></li>
                <li><span><strong>Who said it</strong>, and when they died.</span></li>
                <li><span><strong>The book</strong> it comes from, with volume and page.</span></li>
                <li><span><strong>A permanent number</strong> to cite, link or search.</span></li>
              </ol>
            </figure>
          </div>
        </section>
      ) : null}

      {/* 4. Share: show the product, not a description of it. */}
      {phone ? (
        <section className="v4-band v4-share" aria-labelledby="share-heading">
          <div className="v4-wrap v4-share-grid">
            <Link href={`/quotes/${phone.slug}`} className="v4-phone" aria-label={`Open today's saying, from ${phone.scholar.name}`} data-tip="Open today's saying">
              <div className="v4-phone-screen" aria-hidden="true">
                <div className="v4-card">
                  <div className="v4-card-top"><span>GEMS OF THE SALAF</span><span lang="ar" dir="rtl">جواهر السلف</span></div>
                  {phone.arabicText ? <p className="v4-card-ar" lang="ar" dir="rtl">{firstWords(phone.arabicText, 18)}</p> : null}
                  <p className="v4-card-en">{firstWords(phone.englishText, 26)}</p>
                  <p className="v4-card-by">— {phone.scholar.name}</p>
                  <p className="v4-card-site">gemsofthesalaf.com{phoneRef ? `   ${phoneRef}` : ''}</p>
                </div>
              </div>
            </Link>
            <div>
              <h2 id="share-heading" className="v4-h2">Share it<br />beautifully.</h2>
              <p className="v4-sub">Any saying becomes a clean image for WhatsApp, Telegram or Instagram, with its source printed on it.</p>
              <Link href={`/quotes/${phone.slug}`} className="btn btn-primary v4-cta" data-tip="Open today's saying and tap Share as image">Try it with today’s saying</Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* 5. Explore. */}
      {topics.length ? (
        <section className="v4-band" aria-labelledby="topics-heading">
          <div className="v4-wrap">
            <div className="v4-section-head">
              <h2 id="topics-heading" className="v4-h2">Read by topic.</h2>
              <Link href="/categories" className="text-link" data-tip="Every topic in the archive">All topics</Link>
            </div>
            <ul className="v4-topics">
              {topics.slice(0, 8).map((topic) => (
                <li key={topic.id}>
                  <Link href={`/categories/${topic.slug}`}>
                    <span className="v4-topic-name">{topic.name}</span>
                    {topic.arabicName ? <span className="v4-topic-ar" lang="ar" dir="rtl">{topic.arabicName}</span> : null}
                    <span className="v4-topic-count">{topic.quoteCount.toLocaleString()}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* 6. Night again: the daily habit. */}
      <section className="v4-night-cta" aria-labelledby="telegram-heading">
        <div className="v4-wrap v4-night-inner">
          <h2 id="telegram-heading" className="v4-h2">A new saying<br />every morning.</h2>
          <a href={TELEGRAM_URL} target="_blank" rel="noreferrer" className="btn v4-btn-light" data-tip="A new saying each morning on Telegram"><Send aria-hidden="true" /> Follow on Telegram</a>
        </div>
      </section>
    </div>
  )
}

function firstWords(text: string, count: number): string {
  const words = text.trim().split(/\s+/)
  return words.length <= count ? text : `${words.slice(0, count).join(' ')}…`
}
