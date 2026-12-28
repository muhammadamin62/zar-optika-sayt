import type { Metadata } from 'next'
import { settings } from '@/lib/db.ts'
import { getT } from '@/lib/til-server.ts'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('To‘lov va yetkazish') })

export default async function Terms() {
  const t = await getT()
  const s = settings()
  return (
    <div className="wrap prose"><div className="glass">
      <h1>{t('To‘lov, yetkazish va qaytarish')}</h1>
      {t.own(s.terms, s.terms_ru).split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
      <h2>{t('Yetkazib berish')}</h2>
      <p>{t.own(s.delivery_info, s.delivery_info_ru)}</p>
    </div></div>
  )
}
