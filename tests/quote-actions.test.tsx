import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QuoteActions } from '@/components/quotes/QuoteActions'
import type { ShareableQuote } from '@/lib/quote-text'

const writeText = vi.fn(async (value: string) => { void value })
const URL_A = 'https://gemsofthesalaf.com/quotes/example'
const URL_B = 'https://gemsofthesalaf.com/quotes/verified'
const bilingual: ShareableQuote = { slug: 'example', arabicText: 'العلم نور', englishText: 'Knowledge is light.', scholarName: 'Sample Scholar', sourceTitle: 'Sample Book' }
const englishOnly: ShareableQuote = { slug: 'verified', arabicText: null, englishText: 'Verified text.', scholarName: 'Sample Scholar' }

function openCopyMenu() {
  fireEvent.click(screen.getByRole('button', { name: /^Copy/ }))
}

beforeEach(() => {
  writeText.mockClear()
  window.localStorage.clear()
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText } })
  Object.defineProperty(window.navigator, 'share', { configurable: true, value: undefined })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: undefined })
})

describe('quote sharing controls', () => {
  it('copies Arabic and English with attribution and link', async () => {
    render(<QuoteActions quote={bilingual} canonicalUrl={URL_A} />)
    openCopyMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy Arabic & English' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`العلم نور\n\nKnowledge is light.\n\n— Sample Scholar, Sample Book\n${URL_A}`))
    expect((await screen.findByRole('status')).textContent).toBe('Arabic and English copied')
  })

  it('falls back to the selection-based copy when clipboard permission is denied', async () => {
    writeText.mockRejectedValueOnce(new Error('Clipboard permission denied'))
    const execCommand = vi.fn(() => true)
    Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand })
    render(<QuoteActions quote={englishOnly} canonicalUrl={URL_B} />)
    openCopyMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy English' }))
    await waitFor(() => expect(execCommand).toHaveBeenCalledWith('copy'))
    expect((await screen.findByRole('status')).textContent).toBe('English copied')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('hides Arabic copy options when there is no Arabic text', () => {
    render(<QuoteActions quote={englishOnly} canonicalUrl={URL_B} />)
    openCopyMenu()
    expect(screen.queryByRole('menuitem', { name: 'Copy Arabic' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Copy link' })).toBeTruthy()
  })

  it('uses URL-copy fallback when native share is unavailable', async () => {
    render(<QuoteActions quote={englishOnly} canonicalUrl={URL_B} />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(URL_B))
    expect((await screen.findByRole('status')).textContent).toBe('Link copied')
  })

  it('uses native share with the attributed text and canonical URL when available', async () => {
    const share = vi.fn(async (data: ShareData) => { void data })
    Object.defineProperty(window.navigator, 'share', { configurable: true, value: share })
    render(<QuoteActions quote={bilingual} canonicalUrl={URL_A} />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    await waitFor(() => expect(share).toHaveBeenCalledWith({
      title: 'Gems of the Salaf',
      text: 'العلم نور\n\nKnowledge is light.\n\n— Sample Scholar, Sample Book',
      url: URL_A,
    }))
    expect((await screen.findByRole('status')).textContent).toBe('Share sheet opened')
  })

  it('copies the link when native sharing fails', async () => {
    const share = vi.fn(async () => { throw new Error('Share failed') })
    Object.defineProperty(window.navigator, 'share', { configurable: true, value: share })
    render(<QuoteActions quote={englishOnly} canonicalUrl={URL_B} />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(URL_B))
    expect((await screen.findByRole('status')).textContent).toBe('Sharing failed; link copied instead')
  })

  it('reports a useful error when neither sharing nor clipboard fallback works', async () => {
    writeText.mockRejectedValueOnce(new Error('Clipboard unavailable'))
    render(<QuoteActions quote={englishOnly} canonicalUrl={URL_B} />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect((await screen.findByRole('status')).textContent).toBe('Sharing is unavailable and the link could not be copied. Copy the page address manually.')
  })

  it('saves and unsaves the quote on this device', async () => {
    render(<QuoteActions quote={bilingual} canonicalUrl={URL_A} />)
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Saved$/ }).getAttribute('aria-pressed')).toBe('true'))
    expect(JSON.parse(window.localStorage.getItem('gems:saved:v1') ?? '[]')[0].slug).toBe('example')
    fireEvent.click(screen.getByRole('button', { name: /Saved$/ }))
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem('gems:saved:v1') ?? '[]')).toHaveLength(0))
  })
})
