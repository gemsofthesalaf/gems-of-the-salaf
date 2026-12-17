import type { Metadata } from 'next'
import { shareMetadata } from '@/lib/site'
import { DirectoryListing } from '@/components/directory/DirectoryListing'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Topics',
  description: 'Browse sayings of the Salaf by topic.',
  alternates: { canonical: '/categories' },
  ...shareMetadata('Topics', 'Browse sayings of the Salaf by topic.', '/categories'),
}

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <DirectoryListing kind="categories" title="Topics" description="Read the sayings grouped by theme." rawSearchParams={await searchParams} />
}
