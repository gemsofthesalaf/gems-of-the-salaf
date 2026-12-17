'use client'

import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as Dialog from '@radix-ui/react-dialog'
import { Clock, CornerDownLeft, Search, Shuffle, X } from 'lucide-react'
import type { Suggestion } from '@/app/api/suggest/route'
import { SearchIndex, type SearchDoc } from '@/lib/search-engine'
import { formatRef } from '@/lib/quote-text'

const RECENT_KEY = 'gems:recent-searches'
const RECENT_MAX = 6

function readRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string').slice(0, RECENT_MAX) : []
  } catch { return [] }
}

function rememberSearch(q: string) {
  try {
    const next = [q, ...readRecent().filter((item) => item.toLowerCase() !== q.toLowerCase())].slice(0, RECENT_MAX)
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch { /* private mode */ }
}

type Option = { id: string; kind: 'search' | 'recent' | 'result' | Suggestion['kind']; label: string; href: string; detail?: string }

// Loaded once per visit, then every keystroke searches locally in a few milliseconds.
let indexPromise: Promise<SearchIndex | null> | null = null
function loadIndex(): Promise<SearchIndex | null> {
  indexPromise ??= fetch('/api/search-index')
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { docs?: SearchDoc[] } | null) => (data?.docs ? new SearchIndex(data.docs) : null))
    .catch(() => { indexPromise = null; return null })
  return indexPromise
}

/** Search with suggestions as you type, keyboard selection and recent searches. */
export function SearchPanel({ open, onOpenChange, initialQuery = '', returnFocus }: { open: boolean; onOpenChange: (open: boolean) => void; initialQuery?: string; returnFocus?: RefObject<HTMLElement | null> }) {
  const router = useRouter()
  const listId = useId()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  // Text typed into the home search field before the panel opened carries over.
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open) { setQuery(initialQuery); setActive(0) }
  }
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  // Bumped when recent searches are cleared so the list re-reads storage.
  const [recentVersion, setRecentVersion] = useState(0)
  const requestId = useRef(0)
  const [index, setIndex] = useState<SearchIndex | null>(null)

  useEffect(() => {
    if (!open || index) return
    let cancelled = false
    loadIndex().then((loaded) => { if (!cancelled && loaded) setIndex(loaded) })
    return () => { cancelled = true }
  }, [open, index])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return
    const id = ++requestId.current
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`)
        const data = (await response.json()) as { suggestions: Suggestion[] }
        if (id === requestId.current) setSuggestions(data.suggestions)
      } catch { /* offline: plain search still works */ }
    }, 120)
    return () => window.clearTimeout(timer)
  }, [query])

  const q = query.trim()
  // The panel only renders in the browser (portal, when open), so reading storage here is safe.
  const recent = open && !q && recentVersion >= 0 ? readRecent() : []
  const options: Option[] = q
    ? [
        { id: 'search', kind: 'search', label: q, href: `/quotes?q=${encodeURIComponent(q)}` },
        ...(index && q.length >= 2 ? index.search(q, {}, 4) : []).map(({ doc }) => ({
          id: `q-${doc.id}`,
          kind: 'result' as const,
          label: doc.en.slice(0, 240),
          detail: [doc.scholar, formatRef(doc.ref)].filter(Boolean).join(', '),
          href: `/quotes/${doc.slug}`,
        })),
        ...(q.length >= 2 ? suggestions : []).map((item, index) => ({ id: `s${index}`, kind: item.kind, label: item.label, href: item.href })),
      ]
    : recent.map((item, index) => ({ id: `r${index}`, kind: 'recent' as const, label: item, href: `/quotes?q=${encodeURIComponent(item)}` }))

  function go(option: Option | undefined) {
    if (!option) {
      if (!q) { setQuery(''); onOpenChange(false); router.push('/quotes') }
      return
    }
    if (option.kind === 'search' || option.kind === 'recent') rememberSearch(option.label)
    setQuery('')
    setSuggestions([])
    onOpenChange(false)
    router.push(option.href)
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setActive(0)
        else { setQuery(''); setSuggestions([]) }
        onOpenChange(next)
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="search-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            const target = returnFocus?.current
            if (target && target.isConnected) { event.preventDefault(); target.focus({ preventScroll: true }) }
          }}
        >
          <Dialog.Title className="sr-only">Search the archive</Dialog.Title>
          <form
            action="/quotes"
            method="get"
            role="search"
            onSubmit={(event) => { event.preventDefault(); go(options[active]) }}
          >
            <Search aria-hidden="true" />
            <label htmlFor="dialog-search" className="sr-only">Search words, scholars, books or topics</label>
            <input
              id="dialog-search"
              name="q"
              type="search"
              role="combobox"
              aria-expanded={options.length > 0}
              aria-controls={listId}
              aria-activedescendant={options[active] ? `${listId}-${options[active].id}` : undefined}
              aria-autocomplete="list"
              maxLength={200}
              autoFocus
              autoComplete="off"
              placeholder="Search words, scholars, books…"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setActive(0) }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') { event.preventDefault(); setActive((index) => Math.min(options.length - 1, index + 1)) }
                if (event.key === 'ArrowUp') { event.preventDefault(); setActive((index) => Math.max(0, index - 1)) }
              }}
            />
            {query ? <button type="button" className="btn btn-icon" aria-label="Clear search" onClick={() => setQuery('')}><X aria-hidden="true" /></button> : null}
          </form>

          {options.length ? (
            <>
              {!q ? <p className="search-group-label">Recent searches</p> : null}
              <ul id={listId} role="listbox" aria-label={q ? 'Suggestions' : 'Recent searches'} className="search-options">
                {options.map((option, index) => (
                  <li
                    key={option.id}
                    id={`${listId}-${option.id}`}
                    role="option"
                    aria-selected={index === active}
                    className="search-option"
                    onMouseEnter={() => setActive(index)}
                    onMouseDown={(event) => { event.preventDefault(); go(option) }}
                  >
                    {option.kind === 'recent' ? <Clock aria-hidden="true" /> : option.kind === 'search' ? <Search aria-hidden="true" /> : null}
                    <span className="search-option-label">
                      {option.kind === 'search' ? <>Search sayings for <strong>{option.label}</strong></> : <span className="search-option-text">{option.label}</span>}
                      {option.detail ? <span className="search-option-detail">{option.detail}</span> : null}
                    </span>
                    {option.kind !== 'search' && option.kind !== 'recent' && option.kind !== 'result' ? <span className="search-option-kind">{option.kind}</span> : null}
                    {index === active ? <CornerDownLeft aria-hidden="true" className="search-option-enter" /> : null}
                  </li>
                ))}
              </ul>
              {!q ? (
                <button type="button" className="search-clear-recent" onClick={() => { try { window.localStorage.removeItem(RECENT_KEY) } catch { /* ignore */ } setRecentVersion((value) => value + 1) }}>
                  Clear recent searches
                </button>
              ) : null}
            </>
          ) : null}

          <div className="search-dialog-hints">
            <Dialog.Close asChild><Link href="/random" prefetch={false}><Shuffle aria-hidden="true" /> Random saying</Link></Dialog.Close>
            <Dialog.Close asChild><Link href="/categories">Browse topics</Link></Dialog.Close>
            <Dialog.Close asChild><Link href="/scholars">Browse scholars</Link></Dialog.Close>
            <span className="search-shortcut-hint">Press <kbd>/</kbd> anywhere to search</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
