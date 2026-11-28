import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { X } from 'lucide-react'
import { QuoteCard } from '@/components/quotes/QuoteCard'
import { DataUnavailable, EmptyState } from '@/components/common/DataState'
import { Pagination } from '@/components/common/Pagination'
import { getQuoteFilterOptions, getQuoteSlugByRef, searchQuotes } from '@/data/cached'
import { parseRef } from '@/lib/quote-text'
import { ArchiveFilters } from '@/components/quotes/ArchiveFilters'
import type { QuoteFilterOptions } from '@/data/public'
import { parseQuoteSearchParams, type QuoteSearchParams } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Sayings',
  description: 'Search sayings of the Salaf in Arabic and English by words, scholar, topic, source, translator or tag.',
  alternates: { canonical: '/quotes' },
  openGraph: {
    title: 'Sayings',
    description: 'Search sayings of the Salaf in Arabic and English by words, scholar, topic, source, translator or tag.',
    url: '/quotes',
  },
}

type RawSearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function QuotesPage({ searchParams }: { searchParams: RawSearchParams }) {
  const rawParams = await searchParams
  const params = parseQuoteSearchParams(rawParams)
  if (hasNonCanonicalSearchParams(rawParams, params)) redirect(buildQuoteUrl(params))
  // Typing a citation number (e.g. GS-0142) goes straight to that saying.
  const refNo = parseRef(params.q)
  if (refNo) {
    const match = await getQuoteSlugByRef(refNo)
    if (match.ok && match.data) redirect(`/quotes/${match.data}`)
  }
  const [quotes, filters] = await Promise.all([searchQuotes(params), getQuoteFilterOptions()])

  if (quotes.ok && quotes.data.total > 0 && params.page > quotes.data.totalPages) {
    redirect(buildQuoteUrl({ ...params, page: quotes.data.totalPages }))
  }

  const filterOptions = filters.ok ? filters.data : null
  const chips = activeFilterChips(params, filterOptions)
  const hasFilters = Boolean(params.q) || chips.length > 0

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1>Sayings</h1>
        <p>Search by words in Arabic or English, or narrow by scholar, topic, book, translator or tag.</p>
      </header>

      <ArchiveFilters options={filterOptions} values={{ q: params.q, scholar: params.scholar, category: params.category, source: params.source, translator: params.translator, tag: params.tag, sort: params.sort }} activeCount={chips.length} />

      {!quotes.ok ? <DataUnavailable message={quotes.message} /> : (
        <section aria-labelledby="results-heading">
          <div className="results-heading-row">
            <div>
              <span>{quotes.data.total.toLocaleString()} {quotes.data.total === 1 ? 'saying' : 'sayings'}</span>
              <h2 id="results-heading">{params.q ? <>Results for “{params.q}”</> : hasFilters ? 'Filtered quotes' : 'Newest first'}</h2>
            </div>
            {quotes.data.totalPages > 1 ? <p>Page {params.page} of {quotes.data.totalPages}</p> : null}
          </div>
          {chips.length || params.q ? (
            <div className="active-filters" aria-label="Active filters">
              {params.q ? <Link className="chip" href={buildQuoteUrl({ ...params, q: '', page: 1 })} aria-label={`Remove search “${params.q}”`}>“{params.q}” <X aria-hidden="true" /></Link> : null}
              {chips.map((chip) => (
                <Link key={chip.key} className="chip" href={buildQuoteUrl({ ...params, [chip.key]: undefined, page: 1 })} aria-label={`Remove ${chip.label} filter`}>
                  {chip.label}: {chip.value} <X aria-hidden="true" />
                </Link>
              ))}
              <Link href="/quotes" className="clear-all">Clear all</Link>
            </div>
          ) : null}
          {quotes.data.items.length ? (
            <div className="quote-list">{quotes.data.items.map((quote) => <QuoteCard key={quote.id} quote={quote} highlight={params.q} />)}</div>
          ) : (
            <EmptyState title="No quotes match" description="Try fewer words, a different spelling, or remove a filter." clearHref="/quotes" />
          )}
          <Pagination pathname="/quotes" params={searchRecord(params)} page={params.page} totalPages={quotes.data.totalPages} />
        </section>
      )}
    </div>
  )
}

const CHIP_FIELDS = [
  ['scholar', 'Scholar', 'scholars'],
  ['category', 'Topic', 'categories'],
  ['source', 'Source', 'sources'],
  ['translator', 'Translator', 'translators'],
  ['tag', 'Tag', 'tags'],
] as const

function activeFilterChips(params: QuoteSearchParams, options: QuoteFilterOptions | null) {
  return CHIP_FIELDS.flatMap(([key, label, list]) => {
    const slug = params[key]
    if (!slug) return []
    const value = options?.[list].find((option) => option.slug === slug)?.label ?? slug
    return [{ key, label, value }]
  })
}

function searchRecord(params: QuoteSearchParams): Record<string, string | undefined> {
  return {
    q: params.q || undefined,
    scholar: params.scholar,
    category: params.category,
    source: params.source,
    translator: params.translator,
    tag: params.tag,
    sort: params.sort === 'latest' ? undefined : params.sort,
  }
}

function buildQuoteUrl(params: QuoteSearchParams): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries({ ...searchRecord(params), page: params.page > 1 ? String(params.page) : undefined })) {
    if (value) query.set(key, value)
  }
  return query.size ? `/quotes?${query}` : '/quotes'
}

function hasNonCanonicalSearchParams(raw: Record<string, string | string[] | undefined>, params: QuoteSearchParams): boolean {
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value
  return Object.values(raw).some((value) => first(value) === '')
    || first(raw.sort) === 'latest'
    || (typeof first(raw.q) === 'string' && first(raw.q) !== params.q)
}
