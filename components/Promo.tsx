import { SoftLink } from './SoftLink.tsx'
import { type Settings } from '@/lib/db.ts'
import { liveSales } from '@/lib/sales.ts'
import { saleText, type Sale } from '@/lib/sale-rule.ts'
import type { T } from '@/lib/til.ts'

/** Chegirmali tovarlar turgan joy: bannerdan bosgan odam aynan o'shalarni ko'radi. */
const placeOf = (s: Sale) => ({ tur: 'tur', kim: 'jins', shakl: 'shakl', uslub: 'uslub' } as Partial<Record<Sale['target'], string>>)[s.target]
const hrefOf = (s: Sale) => {
  const key = placeOf(s)
  return `/?${key && s.target_value !== 'uniseks' ? `${key}=${s.target_value}&` : ''}${s.target === 'linza' ? '' : 'chegirma=1'}#katalog`.replace('/?#', '/#')
}

/** Sahifa tepasidagi e'lon: egasi yozgan matn yoki hozir ishlayotgan chegirma. */
export function Promo({ s, t }: { s: Settings; t: T }) {
  const own = s.banner && t.own(s.banner, s.banner_ru)
  const sale = liveSales().find((x) => x.banner)
  if (!own && !sale) return null
  return (
    <div className="promo wrap">
      {own && <p>{own}</p>}
      {sale && (
        <SoftLink href={hrefOf(sale)}>
          <strong>{saleText(sale, t.money)}</strong>
          <span>{t.own(sale.name, sale.name_ru)}</span>
          {sale.ends_at && <small>{t('{sana} gacha', { sana: t.date(sale.ends_at) })}</small>}
        </SoftLink>
      )}
    </div>
  )
}
