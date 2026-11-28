import { describe, expect, it } from 'vitest'
import { attributionLine, formatRef, parseRef, quoteClipboardText } from '@/lib/quote-text'

describe('citation numbers', () => {
  it('formats numbers as GS-0001 and hides missing ones', () => {
    expect(formatRef(142)).toBe('GS-0142')
    expect(formatRef(12345)).toBe('GS-12345')
    expect(formatRef(null)).toBeNull()
    expect(formatRef(0)).toBeNull()
  })

  it('parses the forms people type', () => {
    for (const value of ['GS-0142', 'gs 142', 'GS142', ' gs-142 ']) expect(parseRef(value)).toBe(142)
    for (const value of ['142', 'patience', 'GS-', 'GS-12a']) expect(parseRef(value)).toBeNull()
  })

  it('puts the number in copied attribution only when it exists', () => {
    expect(attributionLine({ scholarName: 'Sample Scholar', sourceTitle: 'Sample Book', refNo: 7 })).toBe('— Sample Scholar, Sample Book [GS-0007]')
    expect(quoteClipboardText({ slug: 's', arabicText: null, englishText: 'Text.', scholarName: 'Sample Scholar' }, 'https://x.test/q')).toBe('Text.\n\n— Sample Scholar\nhttps://x.test/q')
  })
})
