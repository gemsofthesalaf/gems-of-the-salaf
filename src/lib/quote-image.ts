import { attributionLine, formatRef, type ShareableQuote } from '@/lib/quote-text'

const WIDTH = 1080
const HEIGHT = 1350
const PAD = 100

function fontFamily(variable: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
  return value || fallback
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split(/\n+/)) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line)
        line = word
      } else line = next
    }
    if (line) lines.push(line)
  }
  return lines
}

/** Draws a 4:5 quote card (Arabic, English, attribution, site) for Telegram and Instagram. */
export async function renderQuoteImage(quote: ShareableQuote): Promise<Blob> {
  const arabicFont = fontFamily('--font-naskh', 'serif')
  const serifFont = fontFamily('--font-text', 'Georgia, serif')
  const sansFont = fontFamily('--font-ui', 'sans-serif')
  await Promise.all([
    document.fonts.load(`48px ${arabicFont}`, quote.arabicText ?? 'ع'),
    document.fonts.load(`36px ${serifFont}`, quote.englishText),
    document.fonts.load(`600 30px ${serifFont}`, quote.scholarName),
  ]).catch(() => undefined)

  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.strokeStyle = '#e4e7ec'
  ctx.lineWidth = 2
  ctx.strokeRect(40, 40, WIDTH - 80, HEIGHT - 80)

  // Header: brand
  ctx.fillStyle = '#1b2a4a'
  ctx.direction = 'rtl'
  ctx.textAlign = 'right'
  ctx.font = `40px ${arabicFont}`
  ctx.fillText('جواهر السلف', WIDTH - PAD, 150)
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#5d6576'
  ctx.font = `600 22px ${sansFont}`
  ctx.fillText('GEMS OF THE SALAF', PAD, 145)

  // Body: shrink type until Arabic + English fit the available area.
  const top = 230
  const bottom = HEIGHT - 260
  const maxWidth = WIDTH - PAD * 2
  let arabicSize = 60
  let englishSize = 38
  let arabicLines: string[] = []
  let englishLines: string[] = []
  for (let attempt = 0; attempt < 14; attempt += 1) {
    ctx.font = `${arabicSize}px ${arabicFont}`
    arabicLines = quote.arabicText ? wrap(ctx, quote.arabicText, maxWidth) : []
    ctx.font = `${englishSize}px ${serifFont}`
    englishLines = wrap(ctx, quote.englishText, maxWidth)
    const height = arabicLines.length * arabicSize * 1.75 + (arabicLines.length ? 50 : 0) + englishLines.length * englishSize * 1.5
    if (height <= bottom - top) break
    arabicSize = Math.max(30, arabicSize - 4)
    englishSize = Math.max(22, englishSize - 2.5)
  }
  const blockHeight = arabicLines.length * arabicSize * 1.75 + (arabicLines.length ? 50 : 0) + englishLines.length * englishSize * 1.5
  let y = top + Math.max(0, (bottom - top - blockHeight) / 2)

  ctx.fillStyle = '#161b26'
  ctx.direction = 'rtl'
  ctx.textAlign = 'right'
  ctx.font = `${arabicSize}px ${arabicFont}`
  for (const line of arabicLines) {
    y += arabicSize * 1.75
    ctx.fillText(line, WIDTH - PAD, y - arabicSize * 0.45)
  }
  if (arabicLines.length) y += 50

  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#2b3240'
  ctx.font = `${englishSize}px ${serifFont}`
  for (const line of englishLines) {
    y += englishSize * 1.5
    ctx.fillText(line, PAD, y - englishSize * 0.35)
  }

  // Attribution and site
  ctx.fillStyle = '#1b2a4a'
  ctx.fillRect(PAD, HEIGHT - 225, 56, 3)
  ctx.fillStyle = '#161b26'
  ctx.font = `600 32px ${serifFont}`
  ctx.fillText(attributionLine({ scholarName: quote.scholarName }), PAD, HEIGHT - 170)
  if (quote.sourceTitle) {
    ctx.fillStyle = '#5d6576'
    ctx.font = `26px ${sansFont}`
    const [source] = wrap(ctx, quote.sourceTitle, maxWidth)
    ctx.fillText(source, PAD, HEIGHT - 128)
  }
  ctx.fillStyle = '#1b2a4a'
  ctx.font = `600 22px ${sansFont}`
  ctx.fillText(['gemsofthesalaf.com', formatRef(quote.refNo)].filter(Boolean).join('   '), PAD, HEIGHT - 72)

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Image failed'))), 'image/png'))
}

/** Opens the share sheet with the image where supported, otherwise downloads it. */
export async function shareOrDownloadImage(blob: Blob, filename: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: 'Gems of the Salaf' })
    return 'shared'
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
