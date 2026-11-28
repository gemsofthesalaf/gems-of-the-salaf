/** Everything needed to copy, share, save or render a quote outside its page. */
export type ShareableQuote = {
  slug: string
  arabicText: string | null
  englishText: string
  scholarName: string
  scholarSlug?: string
  sourceTitle?: string | null
}

export type CopyMode = 'both' | 'arabic' | 'english'

export function attributionLine(quote: Pick<ShareableQuote, 'scholarName' | 'sourceTitle'>): string {
  return `— ${quote.scholarName}${quote.sourceTitle ? `, ${quote.sourceTitle}` : ''}`
}

/** Copied text always carries who said it and where it came from. */
export function quoteClipboardText(quote: ShareableQuote, url: string, mode: CopyMode = 'both'): string {
  const body = mode === 'arabic' && quote.arabicText ? quote.arabicText
    : mode === 'english' || !quote.arabicText ? quote.englishText
      : `${quote.arabicText}\n\n${quote.englishText}`
  return `${body}\n\n${attributionLine(quote)}\n${url}`
}
