'use client'

import { useRef, useState } from 'react'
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

  function submit() {
    const form = formRef.current
    if (!form) return
    const query = new URLSearchParams()
    const data = new FormData(form)
    const defaultSort = String(data.get('q') ?? '').trim() ? 'relevance' : 'latest'
    for (const [key, value] of data.entries()) {
      const text = String(value).trim()
      if (text && !(key === 'sort' && text === defaultSort)) query.set(key, text)
    }
    router.push(query.size ? `/quotes?${query}` : '/quotes', { scroll: false })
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
      onChange={(event) => { if ((event.target as HTMLElement).tagName === 'SELECT') submit() }}
    >
      <div className="archive-search">
        <label htmlFor="archive-search" className="sr-only">Search quotes</label>
        <div className="search-input-wrap">
          <Search aria-hidden="true" />
          <input id="archive-search" name="q" type="search" maxLength={200} key={values.q} defaultValue={values.q} placeholder="Search sayings…" />
        </div>
        <button type="submit" className="btn btn-primary">Search</button>
        <button type="button" className="btn filter-toggle" aria-expanded={open} aria-controls="filter-grid" onClick={() => setOpen((value) => !value)}>
          <SlidersHorizontal aria-hidden="true" /><span className="filter-toggle-label">Filters{activeCount ? ` (${activeCount})` : ''}</span>
        </button>
      </div>
      <div className="filter-grid" id="filter-grid">
        {FIELDS.map((field) => (
          <FilterSelect key={field.key} name={field.param} label={field.label} all={field.all} value={values[field.param]} options={options?.[field.key] ?? []} counts={counts?.[field.param]} />
        ))}
        <label className="filter-field">
          <span>Sort</span>
          <select name="sort" defaultValue={values.sort} key={values.sort}>
            {values.q ? <option value="relevance">Best match</option> : null}
            <option value="latest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="scholar">Scholar A–Z</option>
            <option value="source">Source A–Z</option>
          </select>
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
      <select name={name} defaultValue={value ?? ''} key={value ?? ''}>
        <option value="">{all}</option>
        {visible.map((option) => <option key={option.id} value={option.slug}>{counts ? `${option.label} (${counts[option.slug] ?? 0})` : option.label}</option>)}
      </select>
    </label>
  )
}
