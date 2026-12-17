import { NextResponse } from 'next/server'
import { getQuoteFilterOptions } from '@/data/cached'
import { getSearchIndex } from '@/data/search'
import { formatRef, parseRef } from '@/lib/quote-text'

export const dynamic = 'force-dynamic'

export type Suggestion = { kind: 'Saying' | 'Scholar' | 'Topic' | 'Book' | 'Tag'; label: string; href: string }
/** Top matching sayings, ranked by the same engine as the Sayings page. */
export type SayingResult = { slug: string; text: string; detail: string }

const LIMIT = 8

/** Search-as-you-type: matching scholars, topics, books and tags, best matches first. */
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)
  const suggestions: Suggestion[] = []
  const results: SayingResult[] = []
  const refNo = parseRef(q)
  if (refNo) suggestions.push({ kind: 'Saying', label: formatRef(refNo) ?? q, href: `/gs/${refNo}` })

  if (q.length >= 2) {
    // Sayings are matched on the server, so phones never download the whole archive.
    const index = await getSearchIndex()
    for (const { doc } of index?.search(q, {}, 4) ?? []) {
      results.push({ slug: doc.slug, text: doc.en.slice(0, 240), detail: [doc.scholar, formatRef(doc.ref)].filter(Boolean).join(', ') })
    }
    const options = await getQuoteFilterOptions()
    if (options.ok) {
      const needle = q.toLocaleLowerCase()
      const groups: Array<[Suggestion['kind'], typeof options.data.scholars, (slug: string) => string]> = [
        ['Scholar', options.data.scholars, (slug) => `/scholars/${slug}`],
        ['Topic', options.data.categories, (slug) => `/categories/${slug}`],
        ['Book', options.data.sources, (slug) => `/sources/${slug}`],
        ['Tag', options.data.tags, (slug) => `/quotes?tag=${encodeURIComponent(slug)}`],
      ]
      const priority: Record<Suggestion['kind'], number> = { Saying: 0, Scholar: 1, Topic: 2, Book: 3, Tag: 4 }
      const scored: Array<{ score: number; item: Suggestion }> = []
      for (const [kind, list, href] of groups) {
        for (const option of list) {
          const label = option.label.toLocaleLowerCase()
          const at = label.indexOf(needle)
          if (at === -1) continue
          // Whole-label match, then word-start match, then anywhere.
          const score = label === needle ? 0 : at === 0 || label[at - 1] === ' ' ? 1 : 2
          scored.push({ score, item: { kind, label: option.label, href: href(option.slug) } })
        }
      }
      // Better match first; on ties prefer scholars, then topics, books and tags; then shorter names.
      scored.sort((a, b) => a.score - b.score || priority[a.item.kind] - priority[b.item.kind] || a.item.label.length - b.item.label.length)
      suggestions.push(...scored.slice(0, LIMIT - suggestions.length).map((entry) => entry.item))
    }
  }

  return NextResponse.json({ q, suggestions, results }, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } })
}
