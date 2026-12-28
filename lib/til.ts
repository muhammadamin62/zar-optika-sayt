// Sayt tili. Kalit so'z o'zbekcha matnning o'zi: tarjimasi topilmasa, o'zbekchasi chiqadi, sahifa hech qachon bo'sh qolmaydi.
import { COLORS, money, num, SHAPES, dateView } from './const.ts'

export type Lang = 'uz' | 'ru'
export type Words = Record<string, string>
type Vars = Record<string, string | number>
export type T = {
  (text: string, vars?: Vars): string
  lang: Lang
  money: (n: number) => string
  date: (iso: string, time?: boolean) => string
  /** Egasi yozgan matnning ruschasi: bo'sh bo'lsa, lug'atdan, u ham bo'lmasa o'zbekchasi. */
  own: (uz: string, ru?: string) => string
  /** Oprava nomi: "TR28018 Kulrang" ichidagi rang yoki shakl nomi tarjima bo'ladi, model kodi o'zgarmaydi. */
  title: (uz: string) => string
}

const MONTHS_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const NAMES = new Set<string>([...Object.values(COLORS).map((c) => c.label), ...Object.values(SHAPES)])
const fill = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (all, k) => String(vars[k] ?? all)) : s)

export function makeT(lang: Lang, words: Words | null): T {
  const ru = lang === 'ru' && words
  const t = ((text, vars) => fill((ru && words[text]) || text, vars)) as T
  t.lang = lang
  t.money = ru ? (n) => `${num(n)}\u00a0сум` : money
  t.date = (iso, time = true) => {
    if (!ru) return dateView(iso, time)
    const d = new Date(Date.parse(iso) + 5 * 3600_000)
    const day = `${d.getUTCDate()} ${MONTHS_RU[d.getUTCMonth()]}`
    return time ? `${day}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}` : day
  }
  t.own = (uz, inRu = '') => (ru ? inRu || words[uz] || uz : uz)
  t.title = (uz) => (ru ? words[uz] || uz.split(' ').map((w) => (NAMES.has(w) ? (words[w] ?? w).toLowerCase() : w)).join(' ') : uz)
  return t
}
