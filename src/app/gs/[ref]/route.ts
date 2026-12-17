import { NextResponse } from 'next/server'
import { getQuoteSlugByRef } from '@/data/cached'

export const dynamic = 'force-dynamic'

/** Short, stable link for a saying by its citation number: /gs/142 -> /quotes/<slug>. */
export async function GET(request: Request, { params }: { params: Promise<{ ref: string }> }) {
  const raw = (await params).ref.replace(/^gs-?/i, '')
  const refNo = /^\d{1,7}$/.test(raw) ? Number(raw) : NaN
  const result = Number.isFinite(refNo) ? await getQuoteSlugByRef(refNo) : null
  const target = result?.ok && result.data ? `/quotes/${result.data}` : `/quotes?q=${encodeURIComponent(`GS-${raw}`)}`
  // Temporary (307), with a short cache: the number is permanent but the slug it points to can change.
  const response = NextResponse.redirect(new URL(target, request.url), { status: 307 })
  response.headers.set('Cache-Control', 'public, max-age=300')
  return response
}
