import 'server-only'

import { getSearchDocuments } from '@/data/cached'
import { SearchIndex, type SearchDoc } from '@/lib/search-engine'

// One index per process, rebuilt only when the cached document list changes.
let memo: { key: string; index: SearchIndex } | null = null

// A fingerprint of every document's content, so an edited saying (same count, same ids) still rebuilds the index.
function keyFor(docs: SearchDoc[]) {
  let hash = 2166136261
  for (const doc of docs) {
    const text = JSON.stringify(doc)
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  }
  return `${docs.length}:${(hash >>> 0).toString(36)}`
}

export async function getSearchIndex(): Promise<SearchIndex | null> {
  const result = await getSearchDocuments()
  if (!result.ok) return null
  const key = keyFor(result.data)
  if (!memo || memo.key !== key) memo = { key, index: new SearchIndex(result.data) }
  return memo.index
}
