import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gems of the Salaf',
    short_name: 'Gems',
    description: 'Sayings of the Salaf in Arabic and English, with their sources.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1b2a4a',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Search sayings', url: '/quotes' },
      { name: 'Saved sayings', url: '/saved' },
      { name: 'Random saying', url: '/random' },
    ],
  }
}
