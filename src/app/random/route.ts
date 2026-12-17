import { NextResponse } from 'next/server'
import { getRandomQuoteSlug } from '@/data/public'

export const dynamic = 'force-dynamic'

/** Sends the visitor to a random published saying ("Random saying"). */
export async function GET(request: Request) {
  const result = await getRandomQuoteSlug()
  const target = result.ok && result.data ? `/quotes/${result.data}` : '/quotes'
  return NextResponse.redirect(new URL(target, request.url), { status: 307, headers: { 'Cache-Control': 'no-store' } })
}
