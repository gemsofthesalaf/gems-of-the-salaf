import type { Metadata, Viewport } from 'next'
import { Aref_Ruqaa, Fraunces, IBM_Plex_Sans, Noto_Naskh_Arabic, Source_Serif_4 } from 'next/font/google'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { MobileTabBar } from '@/components/layout/MobileTabBar'
import { ToastHost } from '@/components/common/Toast'
import { ServiceWorkerRegistration } from '@/components/common/ServiceWorkerRegistration'
import { Tooltips } from '@/components/common/Tooltips'
import { JsonLd } from '@/components/common/JsonLd'
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_NAME_ARABIC } from '@/lib/site'
import './globals.css'

// UI sans, English reading serif, Arabic Naskh: three roles, three clearly different faces.
const uiFont = IBM_Plex_Sans({ variable: '--font-ui', weight: ['400', '500', '600'], subsets: ['latin'], display: 'swap' })
const textFont = Source_Serif_4({ variable: '--font-text', subsets: ['latin'], display: 'swap' })
// Two Arabic weights cover every use (bolder requests use 600); each weight is a large download.
const arabicFont = Noto_Naskh_Arabic({ variable: '--font-naskh', weight: ['400', '600'], subsets: ['arabic'], display: 'swap' })
// Display faces, used only at large sizes: calligraphic Ruq'ah for the Arabic name, Fraunces for English headlines.
// Ruq'ah is used for the home title (the first thing most visitors see) and monograms: one weight only.
const ruqaaFont = Aref_Ruqaa({ variable: '--font-ruqaa', weight: ['700'], subsets: ['arabic'], display: 'swap' })
const displayFont = Fraunces({ variable: '--font-display', subsets: ['latin'], axes: ['opsz', 'SOFT'], display: 'swap' })

export const metadata: Metadata = {
  metadataBase: new URL(absoluteUrl('/')),
  title: { default: `${SITE_NAME} | ${SITE_NAME_ARABIC}`, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: '/' },
  openGraph: {
    title: `${SITE_NAME} | ${SITE_NAME_ARABIC}`,
    description: SITE_DESCRIPTION,
    url: '/',
    siteName: SITE_NAME,
    locale: 'en_US',
    type: 'website',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Gems of the Salaf: sayings of the Salaf in Arabic and English' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    images: ['/og.jpg'],
  },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = { colorScheme: 'light', themeColor: '#ffffff' }

// Applied before paint so a saved theme or Arabic text size never flashes.
const preferencesScript = `try{var d=document.documentElement,t=localStorage.getItem('gems:theme');if(t==='dark'){d.dataset.theme='dark';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','#0e1424');var c=document.querySelector('meta[name="color-scheme"]');if(c)c.setAttribute('content','dark')}if(localStorage.getItem('gems:hide-english')==='true')d.dataset.hideEnglish='true';if(localStorage.getItem('gems:text')==='large')d.dataset.text='large';var s=parseFloat(localStorage.getItem('gems:arabic-scale')||'');if(s>=0.8&&s<=1.6)d.style.setProperty('--arabic-scale',String(s))}catch(e){}`

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const websiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: SITE_NAME_ARABIC,
    url: absoluteUrl('/'),
    description: SITE_DESCRIPTION,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${absoluteUrl('/quotes')}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }

  return (
    <html lang="en" className={`${uiFont.variable} ${textFont.variable} ${arabicFont.variable} ${ruqaaFont.variable} ${displayFont.variable}`} suppressHydrationWarning>
      <body>
        {/* In <body>, not <head>: hosts such as Netlify inject comments into <head>, which breaks hydration. */}
        <script dangerouslySetInnerHTML={{ __html: preferencesScript }} />
        <a className="skip-link" href="#main-content">Skip to main content</a>
        <JsonLd value={websiteSchema} />
        <Header />
        <main id="main-content">{children}</main>
        <Footer />
        <MobileTabBar />
        <ToastHost />
        <ServiceWorkerRegistration />
        <Tooltips />
      </body>
    </html>
  )
}
