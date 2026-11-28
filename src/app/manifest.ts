import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gems of the Salaf',
    short_name: 'Gems',
    description: 'Sayings of the Salaf in Arabic and English, with their sources.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f7f4ee',
    theme_color: '#171614',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Search quotes', url: '/quotes' },
      { name: 'Saved quotes', url: '/saved' },
      { name: 'Random gem', url: '/random' },
    ],
  }
}
