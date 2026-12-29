import { SoftLink } from './SoftLink.tsx'
import { getT } from '@/lib/til-server.ts'

type Side = { count: number; image: string | null }
/** Bosh sahifadagi ikki bo'lim: bolalar va quyoshdan himoya. Ichida haqiqiy tovar turadi, bo'sh bo'lim ko'rinmaydi. */
export async function Sections({ kids, sun }: { kids: Side; sun: Side }) {
  const t = await getT()
  const list = [
    { key: 'bola', href: '/?jins=bola#katalog', title: 'Bolalar uchun', ru: 'Для детей', text: 'Kichik yuzga mos, yengil va qulay gardishlar.', ...kids },
    { key: 'quyosh', href: '/?tur=quyosh#katalog', title: 'Quyoshdan himoya', ru: 'Очки от солнца', text: 'Tayyor quyosh ko‘zoynaklari, xohlasangiz retseptli linza bilan.', ...sun },
  ].filter((x) => x.count && x.image)
  if (!list.length) return null
  return (
    <section className="doors wrap" aria-label={t('Bo‘limlar')} data-one={list.length === 1 || undefined}>
      {list.map((x) => (
        <SoftLink key={x.key} href={x.href} className="door glass card" data-sheen data-door={x.key}>
          <span className="door-text"><strong>{t.own(x.title, x.ru)}</strong><span>{t(x.text)}</span><em>{t('Ko‘rish')}</em></span>
          <span className="tile"><img src={`/rasm/${x.image}-s.webp`} alt="" width="700" height="525" loading="lazy" /></span>
        </SoftLink>
      ))}
    </section>
  )
}
