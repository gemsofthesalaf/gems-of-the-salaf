import type { Metadata } from 'next'
import { shareMetadata } from '@/lib/site'
import { DirectoryListing } from '@/components/directory/DirectoryListing'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Translators',
  description: 'Browse sayings by their English translator.',
  alternates: { canonical: '/translators' },
  ...shareMetadata('Translators', 'The translators of the English text of the sayings.', '/translators'),
}

export default async function TranslatorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <DirectoryListing kind="translators" title="Translators" description="Find sayings by the person who translated them into English." rawSearchParams={await searchParams} />
}
