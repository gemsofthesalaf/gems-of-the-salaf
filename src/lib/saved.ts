'use client'

import { useSyncExternalStore } from 'react'
import type { ShareableQuote } from '@/lib/quote-text'

// Saved quotes live only on this device; no account or server storage is involved.
const KEY = 'gems:saved:v1'
export type SavedQuote = ShareableQuote & { savedAt: string }

const EMPTY: SavedQuote[] = []
let snapshot: SavedQuote[] | null = null
const listeners = new Set<() => void>()

function read(): SavedQuote[] {
  if (snapshot) return snapshot
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    snapshot = Array.isArray(parsed) ? parsed.filter((item): item is SavedQuote => typeof item?.slug === 'string' && typeof item?.englishText === 'string') : []
  } catch {
    snapshot = []
  }
  return snapshot
}

function write(list: SavedQuote[]) {
  snapshot = list
  try { window.localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* storage full or blocked */ }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) { snapshot = null; listener() }
  }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage) }
}

export function useSavedQuotes(): SavedQuote[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}

/** Like useSavedQuotes, but null until the device's list has been read, so pages never flash "nothing saved". */
export function useSavedQuotesOnDevice(): SavedQuote[] | null {
  return useSyncExternalStore(subscribe, read, () => null)
}

export function useIsSaved(slug: string): boolean {
  return useSavedQuotes().some((item) => item.slug === slug)
}

/** Returns true when the quote is now saved. */
export function toggleSaved(quote: ShareableQuote): boolean {
  const list = read()
  if (list.some((item) => item.slug === quote.slug)) {
    write(list.filter((item) => item.slug !== quote.slug))
    return false
  }
  write([{ ...quote, savedAt: new Date().toISOString() }, ...list])
  return true
}

export function removeSaved(slug: string) {
  write(read().filter((item) => item.slug !== slug))
}
