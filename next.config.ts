import type { NextConfig } from 'next'

const SAFETY = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' }, // saytni begona sahifa ichiga joylab, aldab bostirib bo'lmaydi
  { key: 'Referrer-Policy', value: 'same-origin' }, // buyurtmaning maxfiy havolasi boshqa saytlarga ko'rinmaydi
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' }, // faqat https manzilda kuchga kiradi
]
const HIDDEN = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  headers: async () => [
    { source: '/:path*', headers: SAFETY },
    { source: '/admin/:path*', headers: HIDDEN },
    { source: '/buyurtma/:path*', headers: HIDDEN },
    // Yuzni o'lchaydigan dastur faqat saytning o'ziga ulana oladi: kamera tasviri tashqariga chiqmaydi.
    { source: '/yuz/olchov-2/:path*', headers: [{ key: 'Content-Security-Policy', value: `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'` }] },
    { source: '/yuz/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
    // Beta havola telefon asosiy saytga yeta olishini shu rasm bilan tekshiradi (yonaltir.mjs).
    { source: '/belgi-192.png', headers: [{ key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' }] },
  ],
  experimental: {
    // Telefon rasmlari katta bo'ladi: bir martada bir nechta rasm yuklash uchun.
    serverActions: { bodySizeLimit: '40mb' },
  },
}

export default nextConfig
