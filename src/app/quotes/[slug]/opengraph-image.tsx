import { ImageResponse } from 'next/og'
import { getQuoteBySlug } from '@/data/cached'
import { slugSchema } from '@/lib/validation'

export const alt = 'A saying from Gems of the Salaf'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Social preview per quote. The bundled OG font has no Arabic glyphs, so the card uses the English.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const parsed = slugSchema.safeParse((await params).slug)
  const result = parsed.success ? await getQuoteBySlug(parsed.data) : null
  const quote = result?.ok ? result.data : null
  const text = quote ? quote.englishText : 'Sayings of the Salaf in Arabic and English.'
  const clipped = text.length > 260 ? `${text.slice(0, 257).trimEnd()}…` : text
  const fontSize = clipped.length > 180 ? 40 : clipped.length > 100 ? 48 : 58

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 80px', background: '#f7f4ee', color: '#171614', borderBottom: '14px solid #c54f16' }}>
        <div style={{ display: 'flex', fontSize: 24, letterSpacing: 4, color: '#96370d', fontWeight: 700 }}>GEMS OF THE SALAF</div>
        <div style={{ display: 'flex', fontSize, lineHeight: 1.35 }}>“{clipped}”</div>
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 30, color: '#4f4941' }}>
          <div style={{ width: 48, height: 3, background: '#c54f16', marginRight: 20 }} />
          {quote ? quote.scholar.english_name : 'gemsofthesalaf.com'}
        </div>
      </div>
    ),
    size,
  )
}
