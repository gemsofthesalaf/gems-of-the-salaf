import 'server-only'

import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { ARCHIVE_CACHE_TAG } from '@/lib/cache-tags'
import * as archive from '@/data/public'
import type { DataResult } from '@/data/public'

// Five-minute shared cache for public reads. Failures are never cached: the wrapped
// function throws so the next request retries, and callers still get a DataResult.
function cachedRead<A extends unknown[], T>(key: string, read: (...args: A) => Promise<DataResult<T>>) {
  const shared = unstable_cache(async (...args: A) => {
    const result = await read(...args)
    if (!result.ok) throw new Error(result.message)
    return result.data
  }, ['public', key], { tags: [ARCHIVE_CACHE_TAG], revalidate: 300 })

  return cache(async (...args: A): Promise<DataResult<T>> => {
    try {
      return { ok: true, data: await shared(...args) }
    } catch (error) {
      if (error instanceof Error && /NEXT_|dynamic/i.test(error.message)) throw error
      return { ok: false, message: 'The sayings could not be loaded. Please try again in a moment.' }
    }
  })
}

export const getHomeData = cachedRead('home', archive.getHomeData)
export const searchQuotes = cachedRead('search', archive.searchQuotes)
export const getQuoteFilterOptions = cachedRead('filters', archive.getQuoteFilterOptions)
export const getQuoteBySlug = cachedRead('quote', archive.getQuoteBySlug)
export const getRelatedQuotes = cachedRead('related', archive.getRelatedQuotes)
export const getAdjacentQuotes = cachedRead('adjacent', archive.getAdjacentQuotes)
export const getQuoteOfTheDay = cachedRead('daily', archive.getQuoteOfTheDay)
export const getDirectory = cachedRead('directory', archive.getDirectory)
export const getScholarBySlug = cachedRead('scholar', archive.getScholarBySlug)
export const getCategoryBySlug = cachedRead('category', archive.getCategoryBySlug)
export const getSourceBySlug = cachedRead('source', archive.getSourceBySlug)
export const getTranslatorBySlug = cachedRead('translator', archive.getTranslatorBySlug)
export const getQuoteSlugByRef = cachedRead('ref', archive.getQuoteSlugByRef)
export const getSearchDocuments = cachedRead('search-docs', archive.getSearchDocuments)
export const resolveOldQuoteSlug = cachedRead('old-slug', archive.resolveOldQuoteSlug)
