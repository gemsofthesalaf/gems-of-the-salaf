import type { Metadata } from 'next'
import { shareMetadata } from '@/lib/site'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { X } from 'lucide-react'
import { QuoteCard } from '@/components/quotes/QuoteCard'
import { DataUnavailable } from '@/components/common/DataState'
import { Pagination } from '@/components/common/Pagination'
import { getQuoteFilterOptions, getQuoteSlugByRef, searchQuotes } from '@/data/cached'
import { parseRef } from '@/lib/quote-text'
import { ArchiveFilters } from '@/components/quotes/ArchiveFilters'
import { NoResults } from '@/components/quotes/NoResults'
import { defaultQuoteSort, parseQuoteSearchParams, type QuoteSearchParams } from '@/lib/validation'
import { getSearchIndex } from '@/data/search'
import { searchDocToListItem, type DataResult, type QuoteFilterOptions, type QuoteSearchResult } from '@/data/public'
import type { SearchHit } from '@/lib/search-engine'

export const dynamic = 'force-dynamic'

const LIST_DESCRIPTION = 'Search sayings of the Salaf in Arabic and English by words, scholar, topic, book, translator or tag.'

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const raw = await searchParams
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() ?? ''
  const q = one(raw.q).slice(0, 80)
  const page = Number(one(raw.page)) > 1 ? Number(one(raw.page)) : 1
  const filtered = ['scholar', 'category', 'source', 'translator', 'tag'].some((key) => one(raw[key]))
  const title = q ? `Search: ${q}` : page > 1 ? `Sayings, page ${page}` : 'Sayings'
  return {
    title,
    description: LIST_DESCRIPTION,
    alternates: { canonical: '/quotes' },
    // Search and filter results are for readers, not search engines (they would be endless near-duplicates).
    ...(q || filtered || page > 1 ? { robots: { index: false, follow: true } } : {}),
    ...shareMetadata(title, LIST_DESCRIPTION, '/quotes'),
  }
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
  const [quotes, filters, counts] = await Promise.all([rankedSearch(params), getQuoteFilterOptions(), facetCounts(params)])

  if (quotes.ok && quotes.data.total > 0 && params.page > quotes.data.totalPages) {
    redirect(buildQuoteUrl({ ...params, page: quotes.data.totalPages }))
  }

  const filterOptions = filters.ok ? filters.data : null
  const chips = activeFilterChips(params, filterOptions)
  const hasFilters = Boolean(params.q) || chips.length > 0
  // YouTube-style topic chips: every topic that has sayings for the current search.
  const topicChips = (filterOptions?.categories ?? [])
    .map((topic) => ({ slug: topic.slug, label: topic.label, count: counts?.category ? counts.category[topic.slug] ?? 0 : null }))
    .filter((topic) => topic.count === null || topic.count > 0 || topic.slug === params.category)

  return (
    <div className="page-shell archive-page">
      <header className="page-header">
        <h1>Sayings</h1>
        <p>Search in Arabic or English, or narrow by scholar, topic, book, translator or tag.</p>
      </header>

      <div className="archive-layout">
      <ArchiveFilters options={filterOptions} counts={counts} values={{ q: params.q, scholar: params.scholar, category: params.category, source: params.source, translator: params.translator, tag: params.tag, sort: params.sort }} activeCount={chips.length} />

      {!quotes.ok ? <DataUnavailable message={quotes.message} /> : (
        <section aria-labelledby="results-heading" className="archive-results">
          {topicChips.length ? (
            <nav className="chip-row" aria-label="Topics">
              <Link href={buildQuoteUrl({ ...params, category: undefined, page: 1 })} className="chip-tab" aria-current={!params.category ? 'true' : undefined}>All</Link>
              {topicChips.map((topic) => (
                <Link key={topic.slug} href={buildQuoteUrl({ ...params, category: topic.slug, page: 1 })} className="chip-tab" aria-current={params.category === topic.slug ? 'true' : undefined}>
                  {topic.label}{topic.count !== null ? <span>{topic.count}</span> : null}
                </Link>
              ))}
            </nav>
          ) : null}
          <div className="results-heading-row">
            <div>
              <span>{quotes.data.total.toLocaleString()} {quotes.data.total === 1 ? 'saying' : 'sayings'}</span>
              <h2 id="results-heading">{params.q ? <>Results for “{params.q}”</> : hasFilters ? 'Filtered sayings' : 'Newest first'}</h2>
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
          {'partial' in quotes.data && quotes.data.partial ? <p className="partial-note">No saying contains every word of “{params.q}”. Showing the closest matches.</p> : null}
          {quotes.data.items.length ? (
            <div className="quote-list">{quotes.data.items.map((quote) => <QuoteCard key={quote.id} quote={quote} highlight={params.q} />)}</div>
          ) : (
            <NoResults query={params.q} options={filterOptions} />
          )}
          <Pagination pathname="/quotes" params={searchRecord(params)} page={params.page} totalPages={quotes.data.totalPages} />
        </section>
      )}
      </div>
    </div>
  )
}

const CHIP_FIELDS = [
  ['scholar', 'Scholar', 'scholars'],
  ['category', 'Topic', 'categories'],
  ['source', 'Book', 'sources'],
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

const PAGE_SIZE = 18

type FacetField = 'scholar' | 'category' | 'source' | 'translator' | 'tag'
type FacetCounts = Partial<Record<FacetField, Record<string, number>>>

/** How many sayings each filter option would show, given the search and the other filters. */
async function facetCounts(params: QuoteSearchParams): Promise<FacetCounts | null> {
  const index = await getSearchIndex()
  if (!index) return null
  const filters = { scholar: params.scholar, category: params.category, source: params.source, translator: params.translator, tag: params.tag }
  const counts: FacetCounts = {}
  for (const field of ['scholar', 'category', 'source', 'translator', 'tag'] as const) {
    const tally: Record<string, number> = {}
    for (const { doc } of index.search(params.q, { ...filters, [field]: undefined })) {
      const keys = field === 'scholar' ? [doc.scholarSlug] : field === 'source' ? [doc.sourceSlug] : field === 'translator' ? [doc.translatorSlug]
        : field === 'category' ? doc.topics.map(([slug]) => slug) : doc.tags.map(([slug]) => slug)
      for (const key of keys) if (key) tally[key] = (tally[key] ?? 0) + 1
    }
    counts[field] = tally
  }
  return counts
}

/** Ranked search over the in-memory index; falls back to the database search if the index is unavailable. */
async function rankedSearch(params: QuoteSearchParams): Promise<DataResult<QuoteSearchResult & { partial?: boolean }>> {
  const index = await getSearchIndex()
  if (!index) return searchQuotes({ ...params, sort: params.sort === 'relevance' ? 'latest' : params.sort })
  const { hits, complete } = index.searchDetailed(params.q, { scholar: params.scholar, category: params.category, source: params.source, translator: params.translator, tag: params.tag })
  const byDate = (a: SearchHit, b: SearchHit) => (b.doc.publishedAt ?? '').localeCompare(a.doc.publishedAt ?? '')
  const order: Record<QuoteSearchParams['sort'], ((a: SearchHit, b: SearchHit) => number) | null> = {
    relevance: params.q ? null : byDate,
    latest: byDate,
    oldest: (a, b) => -byDate(a, b),
    scholar: (a, b) => a.doc.scholar.localeCompare(b.doc.scholar) || byDate(a, b),
    // Sayings without a book sort last.
    source: (a, b) => (a.doc.source ?? '￿').localeCompare(b.doc.source ?? '￿') || byDate(a, b),
  }
  const compare = order[params.sort]
  if (compare) hits.sort(compare)
  const total = hits.length
  const start = (params.page - 1) * PAGE_SIZE
  return {
    ok: true,
    data: { items: hits.slice(start, start + PAGE_SIZE).map((hit) => searchDocToListItem(hit.doc)), total, page: params.page, pageSize: PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)), partial: !complete },
  }
}

function searchRecord(params: QuoteSearchParams): Record<string, string | undefined> {
  return {
    q: params.q || undefined,
    scholar: params.scholar,
    category: params.category,
    source: params.source,
    translator: params.translator,
    tag: params.tag,
    sort: params.sort === defaultQuoteSort(params) ? undefined : params.sort,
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
    || first(raw.sort) === defaultQuoteSort(params)
    || (typeof first(raw.q) === 'string' && first(raw.q) !== params.q)
}
