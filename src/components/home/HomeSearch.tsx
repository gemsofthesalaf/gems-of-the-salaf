'use client'

import Link from 'next/link'
import { Search } from 'lucide-react'
import { OPEN_SEARCH_EVENT } from '@/components/layout/Header'

/**
 * The hero search. It looks like a field, but opens the full search panel (instant results,
 * suggestions, recent searches) so every search on the site behaves the same way.
 * Without JavaScript it is a plain GET form to /quotes.
 */
export function HomeSearch({ examples }: { examples: string[] }) {
  const open = (event: React.SyntheticEvent, initial = '') => {
    event.preventDefault()
    window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT, { detail: initial }))
  }
  // Opening on focus would trap keyboard users (Tab lands here, Escape returns here, it opens again),
  // so the panel opens on a click or tap, or when the reader starts typing; the typed letter carries over.
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) open(event, event.key)
  }
  return (
    <div className="v4-search-wrap">
      <form action="/quotes" method="get" role="search" className="v4-search" onSubmit={(event) => open(event)}>
        <label htmlFor="home-search" className="sr-only">Search sayings</label>
        <Search aria-hidden="true" />
        <input id="home-search" name="q" type="search" placeholder="Search a word, a scholar or a book" autoComplete="off" onClick={(event) => open(event)} onKeyDown={onKeyDown} onPaste={(event) => open(event, event.clipboardData.getData('text').slice(0, 200))} />
        <kbd className="v4-search-key" aria-hidden="true">/</kbd>
      </form>
      {examples.length ? (
        <p className="v4-examples">
          <span>Try</span>
          {examples.map((example) => <Link key={example} href={`/quotes?q=${encodeURIComponent(example)}`} data-tip={`Search for “${example}”`}>{example}</Link>)}
        </p>
      ) : null}
    </div>
  )
}
