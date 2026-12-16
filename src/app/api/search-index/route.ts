import { NextResponse } from 'next/server'
import { getSearchDocuments } from '@/data/cached'

export const dynamic = 'force-dynamic'

/** The whole published archive in index form, for instant search in the browser. */
export async function GET() {
  const result = await getSearchDocuments()
  if (!result.ok) return NextResponse.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  return NextResponse.json({ docs: result.data }, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400' } })
}
