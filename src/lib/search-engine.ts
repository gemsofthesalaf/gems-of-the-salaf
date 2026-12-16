/**
 * Gems of the Salaf search engine. Dependency-free and isomorphic: the server uses it to rank
 * the archive page, the browser uses the same index for instant results while typing.
 *
 * Matching: Arabic is normalised (harakat, tatweel, alef/ya/ta-marbuta forms, the definite
 * article); English transliterations are folded so "Ibn Taimiya" finds "Ibn Taymiyyah".
 * Ranking: field-weighted TF-IDF, exact > prefix > one-typo matches, documents containing every
 * word first, and a strong bonus when the whole query appears as a phrase.
 */

export type SearchDoc = {
  id: string
  slug: string
  ref: number | null
  ar: string
  en: string
  scholar: string
  scholarAr: string | null
  scholarSlug: string
  death: string | null
  source: string | null
  sourceSlug: string | null
  translator: string | null
  translatorSlug: string | null
  topics: Array<[slug: string, name: string]>
  tags: Array<[slug: string, name: string]>
  featured: boolean
  publishedAt: string | null
}

export type SearchFilters = { scholar?: string; category?: string; source?: string; translator?: string; tag?: string }
export type SearchHit = { doc: SearchDoc; score: number }

/* ---------- normalisation ---------- */

const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g
const ARABIC_ARTICLE = /^(?:وال|بال|كال|فال|لل|ال)(?=.{2,})/
const HAS_ARABIC = /[؀-ۿ]/

export function normalizeArabic(value: string): string {
  return value
    .replace(ARABIC_MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
}

/** Folds common transliteration differences: Taymiyyah / Taimiya / Taymiyya -> "taimia". */
export function foldLatin(token: string): string {
  return token
    .replace(/ee/g, 'i').replace(/oo|ou/g, 'u')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1')
    .replace(/([aeiou])h$/, '$1')
}

function normalizeToken(raw: string): string {
  if (HAS_ARABIC.test(raw)) return normalizeArabic(raw).replace(ARABIC_ARTICLE, '')
  return foldLatin(raw)
}

function cleanText(value: string): string {
  // Arabic vowel marks are combining characters: drop them before splitting into words,
  // otherwise a word written with harakat breaks into fragments.
  return value
    .replace(ARABIC_MARKS, '')
    .normalize('NFKD')
    .replace(ARABIC_MARKS, '')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’‘`ʿʾ]/g, '')
}

export function tokenize(value: string): string[] {
  const tokens = cleanText(value).match(/[\p{L}\p{N}]+/gu) ?? []
  return tokens.map(normalizeToken).filter((token) => token.length > 0)
}

/* ---------- index ---------- */

/** Small English words help phrase matching but are not required in every result. */
const STOPWORDS = new Set(['a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'from', 'with', 'and', 'or', 'it', 'its', 'that', 'this', 'as', 'he', 'his', 'she', 'her', 'they', 'we', 'you', 'i', 'not', 'no'])

const FIELD_WEIGHTS = { scholar: 4, topics: 3, tags: 2.5, source: 2.5, translator: 1.5, english: 1, arabic: 1.2 } as const

type Postings = Map<number, number>

export class SearchIndex {
  readonly docs: SearchDoc[]
  private readonly postings = new Map<string, Postings>()
  private readonly terms: string[]
  private readonly phraseText: string[]

  constructor(docs: SearchDoc[]) {
    this.docs = docs
    this.phraseText = docs.map((doc) => ` ${tokenize(`${doc.en} ${doc.ar}`).join(' ')} `)
    docs.forEach((doc, index) => {
      const fields: Array<[keyof typeof FIELD_WEIGHTS, string]> = [
        ['scholar', `${doc.scholar} ${doc.scholarAr ?? ''}`],
        ['topics', doc.topics.map(([, name]) => name).join(' ')],
        ['tags', doc.tags.map(([, name]) => name).join(' ')],
        ['source', doc.source ?? ''],
        ['translator', doc.translator ?? ''],
        ['english', doc.en],
        ['arabic', doc.ar],
      ]
      for (const [field, text] of fields) {
        const counts = new Map<string, number>()
        for (const token of tokenize(text)) counts.set(token, (counts.get(token) ?? 0) + 1)
        for (const [token, count] of counts) {
          let posting = this.postings.get(token)
          if (!posting) this.postings.set(token, (posting = new Map()))
          posting.set(index, (posting.get(index) ?? 0) + FIELD_WEIGHTS[field] * (1 + Math.log(count)))
        }
      }
    })
    this.terms = [...this.postings.keys()].sort()
  }

  private idf(term: string): number {
    return Math.log(1 + this.docs.length / (this.postings.get(term)?.size ?? 1))
  }

  /** Terms this query token can match, with how strongly (exact 1, prefix 0.75, one typo 0.55). */
  private variants(token: string, allowPrefix: boolean): Array<[string, number]> {
    const found: Array<[string, number]> = []
    if (this.postings.has(token)) found.push([token, 1])
    if (allowPrefix && token.length >= 2) {
      let low = 0
      let high = this.terms.length
      while (low < high) { const mid = (low + high) >> 1; if (this.terms[mid] < token) low = mid + 1; else high = mid }
      for (let i = low; i < this.terms.length && found.length < 60 && this.terms[i].startsWith(token); i += 1) {
        if (this.terms[i] !== token) found.push([this.terms[i], 0.75])
      }
    }
    if (token.length >= 4 && found.length < 3) {
      const limit = token.length >= 8 ? 2 : 1
      for (const term of this.terms) {
        if (Math.abs(term.length - token.length) > limit || term[0] !== token[0] || term === token) continue
        if (withinDistance(token, term, limit)) found.push([term, 0.55])
      }
    }
    return found
  }

  search(query: string, filters: SearchFilters = {}, limit = Infinity): SearchHit[] {
    return this.searchDetailed(query, filters, limit).hits
  }

  /** Like search(), and reports whether the hits contain every word (false = closest partial matches). */
  searchDetailed(query: string, filters: SearchFilters = {}, limit = Infinity): { hits: SearchHit[]; complete: boolean } {
    const allowed = (doc: SearchDoc) =>
      (!filters.scholar || doc.scholarSlug === filters.scholar)
      && (!filters.source || doc.sourceSlug === filters.source)
      && (!filters.translator || doc.translatorSlug === filters.translator)
      && (!filters.category || doc.topics.some(([slug]) => slug === filters.category))
      && (!filters.tag || doc.tags.some(([slug]) => slug === filters.tag))

    const tokens = [...new Set(tokenize(query))].slice(0, 12)
    if (!tokens.length) {
      return { hits: this.docs.filter(allowed).map((doc) => ({ doc, score: 0 })), complete: true }
    }

    const content = tokens.filter((token) => !STOPWORDS.has(token))
    const required = content.length ? content : tokens
    const scores = new Map<number, { score: number; matched: number }>()
    required.forEach((token, position) => {
      const best = new Map<number, number>()
      for (const [term, strength] of this.variants(token, position === required.length - 1 || token.length >= 3)) {
        const idf = this.idf(term)
        for (const [docIndex, weight] of this.postings.get(term) ?? []) {
          const value = strength * idf * weight
          if (value > (best.get(docIndex) ?? 0)) best.set(docIndex, value)
        }
      }
      for (const [docIndex, value] of best) {
        const entry = scores.get(docIndex) ?? { score: 0, matched: 0 }
        entry.score += value
        entry.matched += 1
        scores.set(docIndex, entry)
      }
    })

    const phrase = tokens.length > 1 ? ` ${tokens.join(' ')} ` : null
    let hits: Array<SearchHit & { matched: number }> = []
    for (const [docIndex, entry] of scores) {
      const doc = this.docs[docIndex]
      if (!allowed(doc)) continue
      let score = entry.score * (entry.matched / required.length) ** 2
      if (phrase && this.phraseText[docIndex].includes(phrase)) score *= 2.5
      if (doc.featured) score *= 1.05
      hits.push({ doc, score, matched: entry.matched })
    }
    // Prefer documents that contain every word; fall back to partial matches only if none do.
    const complete = hits.filter((hit) => hit.matched === required.length)
    if (complete.length) hits = complete
    hits.sort((a, b) => b.score - a.score || (b.doc.publishedAt ?? '').localeCompare(a.doc.publishedAt ?? ''))
    return { hits: hits.slice(0, limit).map(({ doc, score }) => ({ doc, score })), complete: complete.length > 0 || hits.length === 0 }
  }
}

/** Bounded Levenshtein: true when the edit distance between a and b is at most max. */
function withinDistance(a: string, b: string, max: number): boolean {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j += 1) {
      const value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      current.push(value)
      if (value < rowMin) rowMin = value
    }
    if (rowMin > max) return false
    previous = current
  }
  return previous[b.length] <= max
}
