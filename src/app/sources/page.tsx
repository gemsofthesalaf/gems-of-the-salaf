import type { Metadata } from 'next'
import { shareMetadata } from '@/lib/site'
import { DirectoryListing } from '@/components/directory/DirectoryListing'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Books',
  description: 'Browse the books the sayings are taken from.',
  alternates: { canonical: '/sources' },
  ...shareMetadata('Books', 'Browse the books the sayings are taken from.', '/sources'),
}

export default async function SourcesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <DirectoryListing kind="sources" title="Books" description="The books the sayings are taken from." rawSearchParams={await searchParams} />
}
