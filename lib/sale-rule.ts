// Chegirma qoidasi. Bazaga bog'liq emas: admin formasidagi oldindan ko'rish ham, serverdagi narx ham shu yerdan hisoblanadi.
import { GENDERS, KINDS, SHAPES } from './const.ts'

export type SaleKind = 'foiz' | 'sum'
export const TARGETS = {
  hammasi: 'Hamma opravalar',
  tur: 'Bo‘lim',
  kim: 'Kim uchunligi',
  brend: 'Brend',
  shakl: 'Shakl',
  uslub: 'Uslub',
  tanlangan: 'Tanlangan opravalar',
  linza: 'Linzalar',
} as const
export type Target = keyof typeof TARGETS
/** Qiymati ro'yxatdan tanlanadigan nishonlar. Uslublar bazada turadi, ularni chaqirgan joy o'zi qo'shadi. */
export const TARGET_VALUES: Partial<Record<Target, Record<string, string | { label: string }>>> = { tur: KINDS, kim: GENDERS, shakl: SHAPES }

export type Sale = {
  id: number; name: string; name_ru: string; kind: SaleKind; value: number; target: Target; target_value: string
  starts_at: string; ends_at: string; active: number; banner: number; created_at: string
}
type Rule = Pick<Sale, 'kind' | 'value' | 'target' | 'target_value'>
export type SaleItem = { id: number; kind: string; gender: string; brand: string; shape: string; style: string }

export const saleIds = (v: string) => v.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0)
export function fits(s: Rule, f: SaleItem): boolean {
  switch (s.target) {
    case 'hammasi': return true
    case 'tur': return f.kind === s.target_value
    case 'kim': return f.gender === s.target_value
    case 'brend': return f.brand === s.target_value
    case 'shakl': return f.shape === s.target_value
    case 'uslub': return f.style === s.target_value
    case 'tanlangan': return saleIds(s.target_value).includes(f.id)
    default: return false
  }
}
export const fitsLens = (s: Rule, id: number) => s.target === 'linza' && (!s.target_value || saleIds(s.target_value).includes(id))

/** Chegirmali narx ming so'mgacha yaxlitlanadi va hech qachon 1 000 so'mdan tushmaydi. */
export function cutPrice(price: number, s: Pick<Sale, 'kind' | 'value'>): number {
  if (price <= 1000) return price
  const raw = s.kind === 'foiz' ? price * (1 - s.value / 100) : price - s.value
  return Math.min(price, Math.max(1000, Math.round(raw / 1000) * 1000))
}
export const saleText = (s: Pick<Sale, 'kind' | 'value'>, money: (n: number) => string) => (s.kind === 'foiz' ? `−${s.value}%` : `−${money(s.value)}`)

export type SaleState = 'ishlayapti' | 'kutyapti' | 'tugagan' | 'toxtagan'
export const SALE_STATES: Record<SaleState, string> = { ishlayapti: 'Hozir ishlayapti', kutyapti: 'Boshlanishini kutyapti', tugagan: 'Muddati tugagan', toxtagan: 'To‘xtatilgan' }
export function saleState(s: Pick<Sale, 'active' | 'starts_at' | 'ends_at'>, at = new Date().toISOString()): SaleState {
  if (s.ends_at && s.ends_at <= at) return 'tugagan'
  if (!s.active) return 'toxtagan'
  return s.starts_at > at ? 'kutyapti' : 'ishlayapti'
}

/** Forma vaqti Toshkent bo'yicha yoziladi, bazada UTC turadi. */
export const fromLocal = (v: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}:00Z`)) ? new Date(Date.parse(`${v}:00Z`) - 5 * 3600_000).toISOString() : '')
export const toLocal = (iso: string) => (iso ? new Date(Date.parse(iso) + 5 * 3600_000).toISOString().slice(0, 16) : '')
