import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Freewheel',
    short_name: 'Freewheel',
    description: 'Catat tabungan servis, penghasilan, dan biaya motormu.',
    lang: 'id',
    start_url: '/home',
    scope: '/',
    display: 'standalone',
    background_color: '#f5f7f5',
    theme_color: '#0f3d2e',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
