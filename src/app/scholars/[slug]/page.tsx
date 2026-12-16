import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Breadcrumbs } from '@/components/common/Breadcrumbs'
import { Monogram } from '@/components/brand/Monogram'
import { getSearchIndex } from '@/data/search'
import { DataUnavailable } from '@/components/common/DataState'
import { JsonLd } from '@/components/common/JsonLd'
import { EntityQuoteCollection } from '@/components/directory/EntityQuoteCollection'
import { getScholarBySlug } from '@/data/cached'
import { absoluteUrl, truncateDescription } from '@/lib/site'
import { parsePageParam, slugSchema } from '@/lib/validation'

export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const parsed = slugSchema.safeParse((await params).slug)
  if (!parsed.success) return { title: 'Scholar not found', robots: { index: false, follow: false } }
  const result = await getScholarBySlug(parsed.data)
  if (!result.ok || !result.data) return { title: 'Scholar not found', robots: { index: false, follow: false } }
  const scholar = result.data
  const description = truncateDescription(scholar.biography ?? `Browse published quotations attributed to ${scholar.english_name}.`)
  const path = `/scholars/${scholar.slug}`
  return { title: scholar.english_name, description, alternates: { canonical: path }, openGraph: { title: scholar.english_name, description, url: path, images: [] }, twitter: { card: 'summary', title: scholar.english_name, description, images: [] } }
}

export default async function ScholarPage({ params, searchParams }: Props) {
  const parsed = slugSchema.safeParse((await params).slug)
  if (!parsed.success) notFound()
  const result = await getScholarBySlug(parsed.data)
  if (!result.ok) return <div className="page-shell"><DataUnavailable message={result.message} headingLevel={1} /></div>
  if (!result.data) notFound()
  const scholar = result.data
  const page = parsePageParam((await searchParams).page)
  // Profile stats from the cached search index (sayings, distinct books and topics).
  const index = await getSearchIndex()
  const docs = index?.docs.filter((doc) => doc.scholarSlug === scholar.slug) ?? null
  const stats = docs ? {
    sayings: docs.length,
    books: new Set(docs.map((doc) => doc.sourceSlug ?? doc.source).filter(Boolean)).size,
    topics: new Set(docs.flatMap((doc) => doc.topics.map(([slug]) => slug))).size,
  } : null
  const schema = {
    '@context': 'https://schema.org', '@type': 'Person', name: scholar.english_name,
    alternateName: scholar.arabic_name ?? undefined, description: scholar.biography ?? undefined,
    url: absoluteUrl(`/scholars/${scholar.slug}`),
  }
  return (
    <div className="page-shell">
      <JsonLd value={schema} />
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Scholars', href: '/scholars' }, { label: scholar.english_name }]} />
      <header className="profile">
        <Monogram arabicName={scholar.arabic_name} name={scholar.english_name} size="xl" />
        <div className="profile-body">
          <h1 className="profile-name">{scholar.english_name}</h1>
          {scholar.arabic_name ? <p className="profile-ar" lang="ar" dir="rtl">{scholar.arabic_name}</p> : null}
          {scholar.death_year ? <p className="profile-dates">Died {scholar.death_year}</p> : null}
          {stats ? (
            <ul className="profile-stats" aria-label="In the archive">
              <li><strong>{stats.sayings}</strong> {stats.sayings === 1 ? 'saying' : 'sayings'}</li>
              <li><strong>{stats.books}</strong> {stats.books === 1 ? 'book' : 'books'}</li>
              <li><strong>{stats.topics}</strong> {stats.topics === 1 ? 'topic' : 'topics'}</li>
            </ul>
          ) : null}
          {scholar.biography ? <p className="profile-bio">{scholar.biography}</p> : null}
        </div>
      </header>
      <EntityQuoteCollection heading={`Sayings of ${scholar.english_name}`} pathname={`/scholars/${scholar.slug}`} filter={{ scholar: scholar.slug }} page={page} />
    </div>
  )
}
