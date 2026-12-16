import Link from 'next/link'
import { SearchX } from 'lucide-react'
import type { QuoteFilterOptions } from '@/data/public'

/** Zero-result search: offer close matches and concrete next steps instead of a dead end. */
export function NoResults({ query, options }: { query: string; options: QuoteFilterOptions | null }) {
  const words = query.toLocaleLowerCase().split(/\s+/).filter((word) => word.length >= 3)
  const pick = (list: QuoteFilterOptions['scholars'] | undefined, href: (slug: string) => string) =>
    (list ?? []).filter((item) => words.some((word) => item.label.toLocaleLowerCase().includes(word))).slice(0, 4).map((item) => ({ ...item, href: href(item.slug) }))
  const matches = [
    ...pick(options?.scholars, (slug) => `/scholars/${slug}`),
    ...pick(options?.categories, (slug) => `/categories/${slug}`),
    ...pick(options?.sources, (slug) => `/sources/${slug}`),
  ].slice(0, 6)

  return (
    <section className="state-panel no-results" aria-labelledby="no-results-heading">
      <SearchX aria-hidden="true" />
      <h2 id="no-results-heading">{query ? <>No sayings match “{query}”</> : 'No sayings match these filters'}</h2>
      {matches.length ? (
        <p>Did you mean {matches.map((item, index) => <span key={item.href}>{index ? ', ' : ''}<Link href={item.href} className="text-link">{item.label}</Link></span>)}?</p>
      ) : null}
      <ul className="search-tips">
        <li>Try fewer words, or one distinctive word.</li>
        <li>Search Arabic without vowel marks (harakat).</li>
        <li>Search by scholar or book name, or a number like <strong>GS-0012</strong>.</li>
      </ul>
      <div className="button-row">
        <Link href="/quotes" className="btn">Clear search</Link>
        <Link href="/categories" className="btn btn-primary">Browse topics</Link>
      </div>
    </section>
  )
}
