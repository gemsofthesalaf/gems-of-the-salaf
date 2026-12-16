import { describe, expect, it } from 'vitest'
import { foldLatin, normalizeArabic, SearchIndex, tokenize, type SearchDoc } from '@/lib/search-engine'

function doc(id: string, over: Partial<SearchDoc>): SearchDoc {
  return {
    id, slug: id, ref: null, ar: '', en: '', scholar: 'Sample Scholar', scholarAr: null, scholarSlug: 'sample',
    death: null, source: null, sourceSlug: null, translator: null, translatorSlug: null, topics: [], tags: [],
    featured: false, publishedAt: '2026-01-01', ...over,
  }
}

const docs = [
  doc('patience-phrase', { en: 'Patience is to faith what the head is to the body.', scholar: 'Ali ibn Abi Talib', scholarSlug: 'ali', topics: [['patience', 'Patience']] }),
  doc('patience-scattered', { en: 'The body needs rest; patience brings faith closer to the head of affairs.' }),
  doc('knowledge', { en: 'Knowledge is light.', ar: 'الْعِلْمُ نُورٌ', scholar: 'Ibn Taymiyyah', scholarAr: 'ابن تيمية', scholarSlug: 'ibn-taymiyyah', sourceSlug: 'majmu', source: 'Majmu al-Fatawa' }),
  doc('qayyim', { en: 'The heart travels to Allah.', scholar: 'Ibn al-Qayyim', scholarSlug: 'ibn-al-qayyim', tags: [['heart', 'heart']] }),
]
const index = new SearchIndex(docs)
const slugs = (query: string, filters = {}) => index.search(query, filters).map((hit) => hit.doc.slug)

describe('normalisation', () => {
  it('strips harakat, unifies letter forms and the definite article', () => {
    expect(normalizeArabic('الْعِلْمُ')).toBe('العلم')
    expect(normalizeArabic('إيمان')).toBe('ايمان')
    expect(tokenize('الْعِلْمُ نُورٌ')).toEqual(['علم', 'نور'])
  })

  it('folds transliteration variants together', () => {
    expect(foldLatin('taymiyyah')).toBe(foldLatin('taimiya'))
    expect(foldLatin('uthaymeen')).toBe(foldLatin('uthaimin'))
    expect(foldLatin('qayyim')).toBe(foldLatin('qaiim'))
  })
})

describe('ranking', () => {
  it('ranks an exact phrase above scattered words', () => {
    expect(slugs('patience is to faith')).toEqual(['patience-phrase', 'patience-scattered'])
  })

  it('weights scholar names strongly', () => {
    expect(slugs('ali')[0]).toBe('patience-phrase')
  })

  it('finds Arabic without harakat or the definite article', () => {
    expect(slugs('علم')).toEqual(['knowledge'])
    expect(slugs('العلم نور')).toEqual(['knowledge'])
  })

  it('tolerates a typo and alternative spellings of names', () => {
    expect(slugs('knowlege')).toEqual(['knowledge'])
    expect(slugs('ibn taimiya')).toEqual(['knowledge'])
    expect(slugs('ibn qaiyim')).toEqual(['qayyim'])
  })

  it('matches the word being typed by prefix', () => {
    expect(slugs('knowl')).toEqual(['knowledge'])
  })

  it('prefers results with every word, falling back to partial matches', () => {
    expect(slugs('heart allah')).toEqual(['qayyim'])
    expect(slugs('heart zzzz')).toEqual(['qayyim'])
  })

  it('applies filters', () => {
    expect(slugs('body', { scholar: 'ali' })).toEqual(['patience-phrase'])
    expect(index.search('', { source: 'majmu' }).map((hit) => hit.doc.slug)).toEqual(['knowledge'])
  })
})
