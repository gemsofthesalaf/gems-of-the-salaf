'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Search, SlidersHorizontal } from 'lucide-react'
import type { FilterOption, QuoteFilterOptions } from '@/data/public'

type Values = { q: string; scholar?: string; category?: string; source?: string; translator?: string; tag?: string; sort: string }

type FilterParam = 'scholar' | 'category' | 'source' | 'translator' | 'tag'
const FIELDS: Array<{ key: keyof QuoteFilterOptions; param: FilterParam; label: string; all: string }> = [
  { key: 'scholars', param: 'scholar', label: 'Scholar', all: 'All scholars' },
  { key: 'categories', param: 'category', label: 'Topic', all: 'All topics' },
  { key: 'sources', param: 'source', label: 'Book', all: 'All books' },
  { key: 'translators', param: 'translator', label: 'Translator', all: 'All translators' },
  { key: 'tags', param: 'tag', label: 'Tag', all: 'All tags' },
]

/** Search + filters; selects apply immediately, the text box on Enter. Works without JS via the form GET. */
export function ArchiveFilters({ options, values, activeCount, counts }: { options: QuoteFilterOptions | null; values: Values; activeCount: number; counts?: Partial<Record<FilterParam, Record<string, number>>> | null }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [open, setOpen] = useState(false)

  const pending = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (pending.current) clearTimeout(pending.current) }, [])

  function submit() {
    if (pending.current) clearTimeout(pending.current)
    const form = formRef.current
    if (!form) return
    const query = new URLSearchParams()
    const data = new FormData(form)
    const q = String(data.get('q') ?? '').trim()
    const newDefault = q ? 'relevance' : 'latest'
    // The sort the page loaded with was the default for the old search, not a choice the reader made;
    // keep it only if the reader changed it, so a new search is ranked by best match.
    const oldDefault = values.q ? 'relevance' : 'latest'
    for (const [key, value] of data.entries()) {
      const text = String(value).trim()
      if (!text) continue
      if (key === 'sort' && (text === newDefault || text === oldDefault || (text === 'relevance' && !q))) continue
      query.set(key, text)
    }
    router.push(query.size ? `/quotes?${query}` : '/quotes', { scroll: false })
  }

  // Keyboard users arrowing through a closed select change its value on every press; wait for them to settle.
  function submitSoon() {
    if (pending.current) clearTimeout(pending.current)
    pending.current = setTimeout(submit, 450)
  }

  return (
    <form
      ref={formRef}
      className="archive-filters"
      method="get"
      action="/quotes"
      role="search"
      data-open={open}
      onSubmit={(event) => { event.preventDefault(); submit() }}
      onChange={(event) => { if ((event.target as HTMLElement).tagName === 'SELECT') submitSoon() }}
    >
      <div className="archive-search">
        <label htmlFor="archive-search" className="sr-only">Search sayings</label>
        <div className="search-input-wrap">
          <Search aria-hidden="true" />
          <input id="archive-search" name="q" type="search" maxLength={200} key={values.q} defaultValue={values.q} placeholder="Search sayings…" />
        </div>
        <button type="submit" className="btn btn-primary" data-tip="Search with these words and filters">Search</button>
        <button type="button" className="btn filter-toggle" data-tip="Narrow by scholar, topic, book, translator or tag" aria-expanded={open} aria-controls="filter-grid" onClick={() => setOpen((value) => !value)}>
          <SlidersHorizontal aria-hidden="true" /><span className="filter-toggle-label">Filters{activeCount ? ` (${activeCount})` : ''}</span>
        </button>
      </div>
      <div className="filter-grid" id="filter-grid">
        {FIELDS.map((field) => (
          <FilterSelect key={field.key} name={field.param} label={field.label} all={field.all} value={values[field.param]} options={options?.[field.key] ?? []} counts={counts?.[field.param]} />
        ))}
        <label className="filter-field">
          <span>Sort</span>
          <SyncedSelect name="sort" value={values.sort}>
            {values.q ? <option value="relevance">Best match</option> : null}
            <option value="latest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="scholar">Scholar A–Z</option>
            <option value="source">Book A–Z</option>
          </SyncedSelect>
        </label>
      </div>
      <noscript><button type="submit" className="btn" style={{ marginTop: '.75rem' }}>Apply filters</button></noscript>
    </form>
  )
}

function FilterSelect({ name, label, all, value, options, counts }: { name: string; label: string; all: string; value?: string; options: FilterOption[]; counts?: Record<string, number> }) {
  // With counts, options with no matching sayings are hidden (unless selected) and the rest show their count.
  const visible = counts ? options.filter((option) => (counts[option.slug] ?? 0) > 0 || option.slug === value) : options
  return (
    <label className="filter-field">
      <span>{label}</span>
      <SyncedSelect name={name} value={value ?? ''}>
        <option value="">{all}</option>
        {visible.map((option) => <option key={option.id} value={option.slug}>{counts ? `${option.label} (${counts[option.slug] ?? 0})` : option.label}</option>)}
      </SyncedSelect>
    </label>
  )
}

// A select that follows the URL after navigation without being re-mounted, so keyboard focus stays on it.
function SyncedSelect({ name, value, children }: { name: string; value: string; children: ReactNode }) {
  const [current, setCurrent] = useState(value)
  const [seen, setSeen] = useState(value)
  if (seen !== value) { setSeen(value); setCurrent(value) }
  return <select name={name} value={current} onChange={(event) => setCurrent(event.target.value)}>{children}</select>
}
