// Chegirmalar bazasi va saytdagi haqiqiy narx. Katalog, savat, buyurtma va bot narxni faqat shu yerdan oladi.
import { has, money } from './const.ts'
import { all, FRAME_CARD_SQL, now, one, run, type Frame, type FrameCard, type Lens } from './db.ts'
import { Stop } from './orders.ts'
import { cutPrice, fits, fitsLens, saleIds, saleState, saleText, TARGETS, TARGET_VALUES, type Sale, type Target } from './sale-rule.ts'
import { styles } from './styles.ts'

export type Priced<T> = T & { sale: Sale | null }

export const allSales = () => all<Sale>('SELECT * FROM sales ORDER BY id DESC')
export const liveSales = (): Sale[] => {
  const at = now()
  return all<Sale>(`SELECT * FROM sales WHERE active = 1 AND starts_at <= ? AND (ends_at = '' OR ends_at > ?) ORDER BY id DESC`, at, at)
}

/** Bir nechta chegirma to'g'ri kelsa, qo'shilib ketmaydi: xaridorga eng arzoni qoladi. */
function best<T extends { price: number; old_price?: number }>(x: T, sales: Sale[]): Priced<T> {
  let price = x.price
  let sale: Sale | null = null
  for (const s of sales) {
    const p = cutPrice(x.price, s)
    if (p < price) { price = p; sale = s }
  }
  return sale ? { ...x, price, old_price: Math.max(x.old_price ?? 0, x.price), sale } : { ...x, sale: null }
}
export function priceFrames<T extends Frame>(list: T[], sales = liveSales()): Priced<T>[] {
  return list.map((f) => best(f, sales.filter((s) => fits(s, f))))
}
export const priceFrame = <T extends Frame>(f: T) => priceFrames([f])[0]
export function priceLenses(list: Lens[]): (Priced<Lens> & { old_price: number })[] {
  const sales = liveSales()
  return list.map((l) => ({ old_price: 0, ...best(l, sales.filter((s) => fitsLens(s, l.id))) }))
}

const HOW_MANY = 200
export function covered(s: Sale): string {
  if (s.target === 'linza') return `${all<{ id: number }>('SELECT id FROM lenses WHERE active = 1').filter((l) => fitsLens(s, l.id)).length} ta linza`
  return `${all<FrameCard>(`${FRAME_CARD_SQL} WHERE f.active = 1`).filter((f) => fits(s, f)).length} ta oprava`
}
const valuesOf = (target: Target) => (target === 'uslub' ? styles() : TARGET_VALUES[target])
export function targetText(s: Sale): string {
  if (s.target === 'hammasi') return TARGETS.hammasi
  if (s.target === 'tanlangan') return `${saleIds(s.target_value).length} ta tanlangan oprava`
  if (s.target === 'linza') return s.target_value ? 'Tanlangan linza' : 'Hamma linzalar'
  const v = valuesOf(s.target)?.[s.target_value]
  return `${TARGETS[s.target]}: ${typeof v === 'object' ? v.label : v ?? s.target_value}`
}

export type SaleInput = Omit<Sale, 'id' | 'created_at'>
export function writeSale(id: number | null, v: SaleInput): number {
  if (!has(TARGETS, v.target)) throw new Stop('Nimaga chegirma berishni tanlang.')
  if (v.kind === 'foiz' ? !(v.value >= 1 && v.value <= 90) : !(v.value >= 1000)) throw new Stop(v.kind === 'foiz' ? 'Foiz 1 dan 90 gacha bo‘ladi.' : 'Summani to‘liq yozing, masalan 20000.')
  const list = valuesOf(v.target)
  if (list ? !has(list, v.target_value) : v.target === 'brend' && !v.target_value) throw new Stop(`${TARGETS[v.target]}ni tanlang.`)
  if (v.target === 'tanlangan') {
    const ids = saleIds(v.target_value).slice(0, HOW_MANY)
    if (!ids.length) throw new Stop('Kamida bitta opravani belgilang.')
    v = { ...v, target_value: ids.join(',') }
  }
  if (v.target === 'hammasi') v = { ...v, target_value: '' }
  if (v.ends_at && v.ends_at <= (v.starts_at || now())) throw new Stop('Tugash vaqti boshlanishidan keyin bo‘lsin.')
  const row = { ...v, name: v.name || 'Chegirma', starts_at: v.starts_at || now() }
  const keys = ['name', 'name_ru', 'kind', 'value', 'target', 'target_value', 'starts_at', 'ends_at', 'active', 'banner'] as const
  const args = keys.map((k) => row[k])
  if (id) {
    if (!run(`UPDATE sales SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...args, id).changes) throw new Stop('Chegirma topilmadi.')
    return id
  }
  return Number(run(`INSERT INTO sales(${keys.join(', ')}, created_at) VALUES(${keys.map(() => '?').join(', ')}, ?)`, ...args, now()).lastInsertRowid)
}
export const getSale = (id: number): Sale => {
  const s = one<Sale>('SELECT * FROM sales WHERE id = ?', id)
  if (!s) throw new Stop('Chegirma topilmadi.')
  return s
}
/** Muddati tugaganini qayta yoqsa, muddatsiz ishlaydi: aks holda tugma hech narsa qilmagandek ko'rinardi. */
export function toggleSale(id: number): string {
  const s = getSale(id)
  const live = saleState(s) === 'ishlayapti' || saleState(s) === 'kutyapti'
  if (live) run('UPDATE sales SET active = 0 WHERE id = ?', id)
  else run(`UPDATE sales SET active = 1, ends_at = CASE WHEN ends_at <> '' AND ends_at <= ? THEN '' ELSE ends_at END WHERE id = ?`, now(), id)
  return `${s.name}, ${saleText(s, money)}: ${live ? 'to‘xtatildi' : 'ishga tushdi'}.`
}
export const dropSale = (id: number) => { getSale(id); run('DELETE FROM sales WHERE id = ?', id) }
export const brands = () => all<{ brand: string }>(`SELECT DISTINCT brand FROM frames WHERE brand <> '' ORDER BY brand`).map((r) => r.brand)
