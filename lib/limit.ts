import { headers } from 'next/headers'

const LOCAL = /^(::1|127\.|::ffff:127\.)/
const MAX_KEYS = 20_000
const g = globalThis as unknown as { __hits?: Map<string, number[]> }
const hits: Map<string, number[]> = (g.__hits ??= new Map())

/** Ishonchli proksi (Caddy, nginx) qo'shgan oxirgi manzil. Undan oldingilarini mijoz o'zi yozishi mumkin. */
export async function clientIp() {
  const h = await headers()
  // Railway xaridorning manzilini alohida sarlavhada beradi, ro'yxat oxirida esa uning o'z proksisi turishi mumkin.
  const f = (process.env.RAILWAY_ENVIRONMENT_ID && h.get('x-real-ip')) || h.get('x-forwarded-for')
  return f?.split(',').at(-1)?.trim().slice(0, 60) || ''
}

/** true qaytarsa, shu kalit bilan juda ko'p urinish bo'lgan. */
export function tooOften(key: string, max: number, minutes: number): boolean {
  const from = Date.now() - minutes * 60_000
  const list = (hits.get(key) ?? []).filter((t) => t > from)
  hits.delete(key) // qayta qo'yilganda ro'yxat oxiriga o'tadi: joy tugasa, eng eskisi tushib qoladi
  hits.set(key, list)
  if (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value!)
  if (list.length >= max) return true
  list.push(Date.now())
  return false
}
/** Manzil (IP) bo'yicha cheklov. */
export async function tooMany(kind: string, max: number, minutes: number): Promise<boolean> {
  const ip = await clientIp()
  // Proksi ortida hamma bitta mahalliy manzildan ko'rinadi: xaridorlarni bekorga to'smaymiz.
  if (!ip || LOCAL.test(ip)) return false
  return tooOften(`${kind}:${ip}`, max, minutes)
}
