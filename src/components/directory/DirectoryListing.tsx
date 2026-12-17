import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, Search } from 'lucide-react'
import { DataUnavailable, EmptyState } from '@/components/common/DataState'
import { Monogram } from '@/components/brand/Monogram'
import { Pagination } from '@/components/common/Pagination'
import { getDirectory } from '@/data/cached'

type DirectoryKind = 'scholars' | 'categories' | 'sources' | 'translators'

const singular: Record<DirectoryKind, string> = {
  scholars: 'scholar',
  categories: 'topic',
  sources: 'book',
  translators: 'translator',
}
const plural: Record<DirectoryKind, string> = {
  scholars: 'scholars',
  categories: 'topics',
  sources: 'books',
  translators: 'translators',
}

export async function DirectoryListing({
  kind,
  title,
  description,
  rawSearchParams,
}: {
  kind: DirectoryKind
  title: string
  description: string
  rawSearchParams: Record<string, string | string[] | undefined>
}) {
  const rawQuery = Array.isArray(rawSearchParams.q) ? rawSearchParams.q[0] : rawSearchParams.q
  const rawPage = Array.isArray(rawSearchParams.page) ? rawSearchParams.page[0] : rawSearchParams.page
  const query = (rawQuery ?? '').replace(/\s+/g, ' ').trim().slice(0, 160)
  const parsedPage = Number.parseInt(rawPage ?? '1', 10)
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.min(parsedPage, 5000) : 1
  const result = await getDirectory(kind, query, page)

  if (result.ok && result.data.total > 0 && page > result.data.totalPages) {
    const target = new URLSearchParams()
    if (query) target.set('q', query)
    if (result.data.totalPages > 1) target.set('page', String(result.data.totalPages))
    redirect(target.size ? `/${kind}?${target}` : `/${kind}`)
  }

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1>{title}</h1>
        <p>{description}</p>
      </header>
      {query || !result.ok || result.data.total >= 20 ? (
      <form method="get" action={`/${kind}`} className="directory-search" role="search">
        <label htmlFor={`${kind}-search`} className="sr-only">Search {plural[kind]}</label>
        <div className="search-input-wrap">
          <Search aria-hidden="true" />
          <input id={`${kind}-search`} type="search" name="q" maxLength={160} defaultValue={query} placeholder={`Search ${plural[kind]}…`} />
        </div>
        <button type="submit" className="btn btn-primary" data-tip="Search this list">Search</button>
        {query ? <Link href={`/${kind}`} className="btn btn-ghost" data-tip="Show the full list again">Clear</Link> : null}
      </form>
      ) : null}

      {!result.ok ? <DataUnavailable message={result.message} /> : (
        <section aria-labelledby={`${kind}-results`}>
          <div className="results-heading-row">
            <div>{query ? <span>{result.data.total.toLocaleString()} {result.data.total === 1 ? singular[kind] : plural[kind]}</span> : null}<h2 id={`${kind}-results`}>{query ? <>Results for “{query}”</> : `${result.data.total.toLocaleString()} ${result.data.total === 1 ? singular[kind] : plural[kind]}`}</h2></div>
            {result.data.totalPages > 1 ? <p>Page {page} of {result.data.totalPages}</p> : null}
          </div>
          {result.data.items.length ? (
            <div className="directory-grid">
              {result.data.items.map((item) => (
                <Link key={item.id} href={`/${kind}/${item.slug}`} className={kind === 'scholars' ? 'directory-card has-monogram' : 'directory-card'}>
                  {kind === 'scholars' ? <Monogram arabicName={item.arabicName} name={item.name} /> : null}
                  <div>
                    <h3>{item.name}</h3>
                    {item.arabicName ? <p lang="ar" dir="rtl" className="directory-arabic">{item.arabicName}</p> : null}
                    {item.secondary ? <p className="directory-secondary">{item.secondary}</p> : null}
                  </div>
                  {item.description ? <p className="directory-description">{item.description}</p> : null}
                  <footer><span>{item.quoteCount.toLocaleString()} {item.quoteCount === 1 ? 'saying' : 'sayings'}</span><span aria-hidden="true"><ArrowRight /></span></footer>
                </Link>
              ))}
            </div>
          ) : <EmptyState title={`No ${plural[kind]} found`} description={query ? 'Try a shorter or different search.' : `No ${plural[kind]} have been added yet.`} clearHref={query ? `/${kind}` : undefined} />}
          <Pagination pathname={`/${kind}`} params={{ q: query || undefined }} page={page} totalPages={result.data.totalPages} />
        </section>
      )}
    </div>
  )
}
