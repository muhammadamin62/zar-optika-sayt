import { randomBytes } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'

const dev = process.env.NODE_ENV !== 'production'

/**
 * Har bir sahifaga bir martalik kalit beriladi. Brauzer faqat shu kalit bilan kelgan dasturni ishga tushiradi:
 * kimdir sahifaga begona kod tiqishtirsa ham, u ishlamaydi va hech qayerga ma'lumot yubora olmaydi.
 */
export function proxy(req: NextRequest) {
  const nonce = randomBytes(16).toString('base64')
  // wasm-unsafe-eval: faqat WebAssembly uchun (yuzni o'lchash eski iPhone'da sahifaning o'zida ishlaydi). Matndan kod yasash (eval) baribir taqiqlangan.
  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? ` 'unsafe-eval'` : ''}`,
    `style-src 'self' 'unsafe-inline'`, // komponentlardagi style={{…}} uchun
    `img-src 'self' data: blob:`,
    `font-src 'self'`,
    `worker-src 'self'`, // yuzni o'lchash (public/yuz/olchov-2)
    `connect-src 'self'${dev ? ' ws: wss:' : ''}`,
    `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`,
  ].join('; ')
  const headers = new Headers(req.headers)
  headers.set('Content-Security-Policy', csp)
  const res = NextResponse.next({ request: { headers } })
  res.headers.set('Content-Security-Policy', csp)
  return res
}

export const config = {
  matcher: [{
    source: '/((?!_next/|rasm/|yuz/|admin/retsept/|admin/zaxira|.*\\.(?:png|svg|webp|ico|txt|xml|webmanifest)$).*)',
    missing: [
      { type: 'header', key: 'next-router-prefetch' },
      { type: 'header', key: 'purpose', value: 'prefetch' },
      { type: 'header', key: 'next-action' }, // forma va rasm yuborish: bu yerdan o'tsa, katta rasm kesilib qoladi
    ],
  }],
}
