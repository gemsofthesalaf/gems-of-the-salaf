import type { Metadata } from 'next'
import { DirectoryListing } from '@/components/directory/DirectoryListing'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Sources',
  description: 'Browse the books the quotes are taken from.',
  alternates: { canonical: '/sources' },
  openGraph: { title: 'Sources', description: 'Browse source works connected to published quotations.', url: '/sources' },
}

export default async function SourcesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <DirectoryListing kind="sources" title="Sources" description="The books and works each quote is taken from." rawSearchParams={await searchParams} />
}
