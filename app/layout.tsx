import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { Scrolled } from '@/components/Scrolled.tsx'
import { settings } from '@/lib/db.ts'
import { getLang, getT } from '@/lib/til-server.ts'
import { publicSite } from '@/lib/telegram.ts'
import './styles/base.css'

// Narx, qoldiq va sozlamalar har doim bazadan yangi olinadi.
export const dynamic = 'force-dynamic'

const involve = localFont({
  src: [
    { path: './fonts/Involve-Regular.woff2', weight: '400' },
    { path: './fonts/Involve-Medium.woff2', weight: '500' },
    { path: './fonts/Involve-SemiBold.woff2', weight: '600' },
    { path: './fonts/Involve-Bold.woff2', weight: '700' },
  ],
  variable: '--font-involve',
  display: 'swap',
})

export const viewport: Viewport = { themeColor: '#fafbfc' }

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  const { shop_name } = settings()
  const site = publicSite()
  return {
    ...(site && { metadataBase: new URL(site) }),
    title: { default: `${shop_name}: ${t('opravalar va linzalar')}`, template: `%s | ${shop_name}` },
    description: t('Oprava va linza tanlang, narxini darhol ko‘ring va buyurtma bering.'),
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang()
  return (
    <html lang={lang} data-scroll-behavior="smooth" className={involve.variable}>
      <body><div className="scene" aria-hidden="true"><i /><i /><i /></div>{children}<Scrolled /></body>
    </html>
  )
}
