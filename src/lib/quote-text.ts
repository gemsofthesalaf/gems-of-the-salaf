/** Everything needed to copy, share, save or render a quote outside its page. */
export type ShareableQuote = {
  slug: string
  arabicText: string | null
  englishText: string
  scholarName: string
  scholarSlug?: string
  sourceTitle?: string | null
  refNo?: number | null
}

/** Permanent citation number as shown to readers, e.g. 142 -> "GS-0142". */
export function formatRef(refNo?: number | null): string | null {
  return refNo && refNo > 0 ? `GS-${String(refNo).padStart(4, '0')}` : null
}

/** Parses "GS-0142", "gs 142" or "GS142" into 142; anything else returns null. */
export function parseRef(value: string): number | null {
  const match = /^\s*gs[-\s]?0*(\d{1,7})\s*$/i.exec(value)
  return match ? Number(match[1]) : null
}

export type CopyMode = 'both' | 'arabic' | 'english'

export function attributionLine(quote: Pick<ShareableQuote, 'scholarName' | 'sourceTitle' | 'refNo'>): string {
  const ref = formatRef(quote.refNo)
  return `— ${quote.scholarName}${quote.sourceTitle ? `, ${quote.sourceTitle}` : ''}${ref ? ` [${ref}]` : ''}`
}

/** Copied text always carries who said it and where it came from. */
export function quoteClipboardText(quote: ShareableQuote, url: string, mode: CopyMode = 'both'): string {
  const body = mode === 'arabic' && quote.arabicText ? quote.arabicText
    : mode === 'english' || !quote.arabicText ? quote.englishText
      : `${quote.arabicText}\n\n${quote.englishText}`
  return `${body}\n\n${attributionLine(quote)}\n${url}`
}
