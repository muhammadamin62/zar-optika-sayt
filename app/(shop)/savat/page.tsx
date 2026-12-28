import type { Metadata } from 'next'
import { Checkout } from '@/components/Checkout.tsx'
import { shopFrames, shopLenses, titleOf } from '@/lib/catalog.ts'
import { settings } from '@/lib/db.ts'
import { getT } from '@/lib/til-server.ts'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('Savat'), robots: { index: false } })

export default async function CartPage() {
  const t = await getT()
  const s = settings()
  const frames = shopFrames().map((f) => ({ id: f.id, slug: f.slug, name: titleOf(f, t), price: f.price, image: f.image, sun: f.kind === 'quyosh' }))
  return (
    <div className="wrap">
      <h1 className="page-title">{t('Savat')}</h1>
      <Checkout frames={frames} lenses={shopLenses(t)} deliveryInfo={t.own(s.delivery_info, s.delivery_info_ru)} />
    </div>
  )
}
