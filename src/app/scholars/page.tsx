import type { Metadata } from 'next'
import { shareMetadata } from '@/lib/site'
import { DirectoryListing } from '@/components/directory/DirectoryListing'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Scholars',
  description: 'Browse the scholars quoted in Gems of the Salaf.',
  alternates: { canonical: '/scholars' },
  ...shareMetadata('Scholars', 'Browse the scholars quoted in Gems of the Salaf.', '/scholars'),
}

export default async function ScholarsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <DirectoryListing kind="scholars" title="Scholars" description="Everyone quoted in the archive, with their sayings." rawSearchParams={await searchParams} />
}
