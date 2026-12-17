export const SITE_NAME = 'Gems of the Salaf'
export const SITE_NAME_ARABIC = 'جواهر السلف'
export const SITE_DESCRIPTION =
  'A searchable scholarly archive of beneficial sayings with Arabic originals, English translations, and transparent source information.'
export const PRODUCTION_URL = 'https://gemsofthesalaf.com'
export const TELEGRAM_URL = 'https://t.me/gemsofthesalaf'

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL

  if (configured) {
    try {
      const parsed = new URL(configured)
      if (parsed.protocol === 'https:' || parsed.hostname === 'localhost') {
        return parsed.origin
      }
    } catch {
      // Fall through to the trusted production origin.
    }
  }

  return PRODUCTION_URL
}

export function absoluteUrl(path = '/'): string {
  return new URL(path, `${getSiteUrl()}/`).toString()
}

export function truncateDescription(value: string, length = 155): string {
  const normalized = value.replace(/\s+/g, ' ').trim()
  if (normalized.length <= length) return normalized
  return `${normalized.slice(0, Math.max(0, length - 1)).trimEnd()}…`
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

export const DEFAULT_SHARE_IMAGE = { url: '/og.jpg', width: 1200, height: 630, alt: 'Gems of the Salaf: sayings of the Salaf in Arabic and English' }

/**
 * Complete sharing metadata for one page. A page-level `openGraph` object replaces the site-wide one
 * instead of merging with it, so every page must carry the site name, locale and an image itself.
 * Pass `ownImage: true` where an opengraph-image file next to the page supplies the picture.
 */
export function shareMetadata(title: string, description: string, url: string, { type = 'website', ownImage = false }: { type?: 'website' | 'article'; ownImage?: boolean } = {}) {
  return {
    openGraph: { title, description, url, siteName: SITE_NAME, locale: 'en_US', type, ...(ownImage ? {} : { images: [DEFAULT_SHARE_IMAGE] }) },
    twitter: { card: 'summary_large_image' as const, title, description, ...(ownImage ? {} : { images: [DEFAULT_SHARE_IMAGE.url] }) },
  }
}

/** The first words of a text, cut at a word boundary, for unique page titles. */
export function openingWords(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim().replace(/^["“'‘]+/, '')
  if (clean.length <= max) return clean.replace(/[.,;:]+$/, '')
  const cut = clean.slice(0, max)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.6)).replace(/[.,;:]+$/, '')}…`
}
