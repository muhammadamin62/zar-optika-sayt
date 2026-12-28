import type { MetadataRoute } from 'next'
import { settings } from '@/lib/db.ts'

export const dynamic = 'force-dynamic'

/** Saytni telefonning bosh ekraniga ilova kabi qo'shish uchun. */
export default function manifest(): MetadataRoute.Manifest {
  const { shop_name } = settings()
  return {
    name: shop_name, short_name: shop_name, description: 'Opravalar va linzalar', lang: 'uz',
    start_url: '/', display: 'standalone', background_color: '#eefbf8', theme_color: '#c9f3ec',
    icons: [
      { src: '/belgi-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/belgi-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/belgi-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
