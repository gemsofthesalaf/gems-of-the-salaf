import 'server-only'

import { getSearchDocuments } from '@/data/cached'
import { SearchIndex, type SearchDoc } from '@/lib/search-engine'

// One index per process, rebuilt only when the cached document list changes.
let memo: { key: string; index: SearchIndex } | null = null

function keyFor(docs: SearchDoc[]) {
  return `${docs.length}:${docs[0]?.id ?? ''}:${docs[0]?.publishedAt ?? ''}:${docs.at(-1)?.id ?? ''}`
}

export async function getSearchIndex(): Promise<SearchIndex | null> {
  const result = await getSearchDocuments()
  if (!result.ok) return null
  const key = keyFor(result.data)
  if (!memo || memo.key !== key) memo = { key, index: new SearchIndex(result.data) }
  return memo.index
}
