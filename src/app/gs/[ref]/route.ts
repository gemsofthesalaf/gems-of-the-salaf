import { NextResponse } from 'next/server'
import { getQuoteSlugByRef } from '@/data/cached'

export const dynamic = 'force-dynamic'

/** Short, permanent link for a saying by its citation number: /gs/142 -> /quotes/<slug>. */
export async function GET(request: Request, { params }: { params: Promise<{ ref: string }> }) {
  const raw = (await params).ref.replace(/^gs-?/i, '')
  const refNo = /^\d{1,7}$/.test(raw) ? Number(raw) : NaN
  const result = Number.isFinite(refNo) ? await getQuoteSlugByRef(refNo) : null
  const target = result?.ok && result.data ? `/quotes/${result.data}` : `/quotes?q=${encodeURIComponent(`GS-${raw}`)}`
  return NextResponse.redirect(new URL(target, request.url), { status: result?.ok && result.data ? 308 : 307 })
}
