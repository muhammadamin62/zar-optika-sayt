// Katalog so'rovlari: filtr, qidiruv, bir modelning boshqa ranglari va o'xshash opravalar.
import { COLORS, FACES, GENDERS, has, KINDS, PRICE_RANGES, SHAPES, SIZES, sizeOf, type Color, type Shape } from './const.ts'
import { all, FRAME_CARD_SQL, type Frame, type FrameCard, type Lens } from './db.ts'
import { discount, frameTitle, matchWord, type CardData } from './frame.ts'
import { RU } from './ru.ts'
import { priceFrames, priceLenses, type Priced } from './sales.ts'
import { styles } from './styles.ts'
import type { T } from './til.ts'

export type Query = Record<string, string>
type Params = Record<string, string | string[] | undefined>
type Item = Priced<FrameCard>
const NEW_DAYS = 14

/** Manzildagi parametrlardan faqat ma'lum va to'g'ri qiymatlarni qoldiradi. */
export function readQuery(sp: Params): Query {
  const q: Query = {}
  const take = (key: string, of: object) => { if (has(of, sp[key])) q[key] = sp[key] as string }
  take('tur', KINDS); take('jins', GENDERS); take('yuz', FACES); take('uslub', styles()); take('shakl', SHAPES); take('rang', COLORS); take('olcham', SIZES); take('narx', PRICE_RANGES)
  if (q.jins === 'uniseks') delete q.jins
  if (sp.tartib === 'arzon' || sp.tartib === 'qimmat') q.tartib = sp.tartib
  if (sp.chegirma === '1') q.chegirma = '1'
  const text = typeof sp.q === 'string' ? sp.q.trim().slice(0, 60) : ''
  if (text) q.q = text
  return q
}

type Cond = { sql: string; args: (string | number)[] }
const plainRu = (s: string) => s.toLowerCase().replaceAll('ё', 'е')
/** "чёрные" ham, "черный" ham "Чёрный"ga to'g'ri keladi: oxirgi ikki harf solishtirilmaydi. */
function matchRu(word: string): [string, string][] {
  const w = plainRu(word)
  if (w.length < 3 || !/[а-я]/.test(w)) return []
  const stem = w.length > 5 ? w.slice(0, -2) : w.slice(0, 4)
  const from = (col: string, of: Record<string, string | { label: string; label_ru?: string }>): [string, string][] =>
    Object.entries(of).flatMap(([k, v]) => (plainRu((typeof v === 'object' && v.label_ru) || RU[typeof v === 'string' ? v : v.label] || '').split(/[\s-]+/).some((x) => x.startsWith(stem)) ? [[col, k] as [string, string]] : []))
  return [...from('shape', SHAPES), ...from('color', COLORS), ...from('style', styles()), ...from('gender', GENDERS), ...from('kind', KINDS)]
}
/** Har bir so'z nomda, kodda, shaklda, rangda, uslubda yoki bo'limda uchrashi kerak: "qora dumaloq", "terra 6219", "детские". */
export function wordsWhere(text: string): Cond {
  const conds = text.split(/\s+/).filter(Boolean).slice(0, 6).map((word): Cond => {
    const m = matchWord(word, styles())
    const keys = [...m.shape.map((k) => ['shape', k]), ...m.color.map((k) => ['color', k]), ...m.style.map((k) => ['style', k]), ...m.gender.map((k) => ['gender', k]), ...m.kind.map((k) => ['kind', k]), ...matchRu(word)]
    return {
      sql: `(f.brand || ' ' || f.name || ' ' || f.code LIKE ? ESCAPE '\\'${keys.map(([col]) => ` OR f.${col} = ?`).join('')})`,
      args: [`%${word.replace(/[\\%_]/g, '\\$&')}%`, ...keys.map(([, k]) => k)],
    }
  })
  return { sql: conds.map((c) => c.sql).join(' AND ') || '1', args: conds.flatMap((c) => c.args) }
}

/** Saytdagi opravalar chegirma hisoblangan narxi bilan, yangisi birinchi. */
const shelf = (where = '1', ...args: (string | number)[]): Item[] =>
  priceFrames(all<FrameCard>(`${FRAME_CARD_SQL} WHERE f.active = 1 AND ${where} ORDER BY f.stock > 0 DESC, f.sample, f.id DESC`, ...args))
export const shopFrame = (slug: string): Priced<Frame> | undefined => shelf('f.slug = ?', slug)[0]
export const shopFrames = () => shelf()
export const shopLenses = (t: T) =>
  priceLenses(all<Lens>('SELECT * FROM lenses WHERE active = 1 ORDER BY sort, id')).map(({ id, name, description, name_ru, description_ru, price, old_price, needs_rx }) =>
    ({ id, name: t.own(name, name_ru), description: t.own(description, description_ru), price, old_price, needs_rx }))
export type ShopLens = ReturnType<typeof shopLenses>[number]

export function findFrames(q: Query): Item[] {
  const words = wordsWhere(q.q ?? '')
  const face = q.yuz ? FACES[q.yuz].shapes : null
  const range = q.narx ? PRICE_RANGES[q.narx] : null
  const list = shelf(words.sql, ...words.args).filter((f) =>
    (!q.tur || f.kind === q.tur)
    && (!q.jins || f.gender === q.jins || (q.jins !== 'bola' && f.gender === 'uniseks'))
    && (!q.uslub || f.style === q.uslub)
    && (!q.shakl || f.shape === q.shakl)
    && (!face || face.includes(f.shape))
    && (!q.rang || f.color === q.rang)
    && (!q.olcham || sizeOf(f.lens_width) === q.olcham)
    && (!range || (f.price >= range.min && f.price <= range.max))
    && (!q.chegirma || f.old_price > f.price))
  // Yuz tanlansa, unga eng yarashadigan shakl birinchi turadi. Tugagan oprava har doim oxirida.
  const by: ((f: Item) => number) | null = q.tartib === 'arzon' ? (f) => f.price : q.tartib === 'qimmat' ? (f) => -f.price : face ? (f) => face.indexOf(f.shape) : null
  return by ? list.sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0) || by(a) - by(b)) : list
}

/** Bir modelning ranglari nom oxiridagi rang kodi yoki rang nomi bilan farqlanadi: 6219 C12, 6219 J01 va 6219 yashil bitta model. */
const TAIL = new RegExp(`\\s+([A-Z]\\d{1,2}[A-Z]?|${Object.values(COLORS).map((c) => c.label).join('|')})$`, 'i')
const modelOf = (f: { brand: string; name: string }) => frameTitle(f).replace(TAIL, '').toLowerCase()
export const titleOf = (f: { brand: string; name: string; name_ru: string }, t: T) =>
  t.lang === 'ru' && f.name_ru ? frameTitle({ brand: f.brand, name: f.name_ru }) : t.title(frameTitle(f))

/** Bazadagi yozuvlarni kartochka ma'lumotiga aylantiradi. */
export function toCards(list: Item[], t: T): CardData[] {
  const colors = new Map<string, Set<Color>>()
  for (const f of shelf()) colors.set(modelOf(f), (colors.get(modelOf(f)) ?? new Set()).add(f.color))
  const recent = Date.now() - NEW_DAYS * 86400_000
  return list.map((f) => ({
    id: f.id, slug: f.slug, title: titleOf(f, t), price: f.price, oldPrice: f.old_price, off: discount(f.price, f.old_price),
    image: f.image, shape: f.shape, color: f.color, kind: f.kind, stock: f.stock,
    fresh: !f.sample && Date.parse(f.created_at) > recent, colors: [...(colors.get(modelOf(f)) ?? [f.color])],
  }))
}
export const allCards = (t: T) => toCards(shelf(), t)

/** Vitrinaga egasi tanlagan opravalar, tanlamagan bo'lsa eng yangi modelning hamma rangi chiqadi. */
export function showcase(t: T): CardData[] {
  const list = shelf().filter((f) => f.image && f.stock > 0)
  const chosen = list.filter((f) => f.top)
  if (chosen.length) return toCards(chosen.slice(0, 5), t)
  const first = list.find((f) => !f.sample) ?? list[0]
  return first ? toCards(list.filter((f) => modelOf(f) === modelOf(first)).slice(0, 5), t) : []
}

/** Bosh sahifa bo'limlari va uslublari uchun: nechta borligi va haqiqiy rasmi. */
/** Bosh sahifa bo'limlari. Uslublar tanlangan yuz va bo'limga qarab sanaladi: bosilsa, albatta oprava chiqadi. */
export function overview(q: Record<string, string> = {}) {
  const list = shelf().filter((f) => f.stock > 0)
  const inTab = (f: Item) => (q.tur ? f.kind === q.tur : f.kind === 'optik') && (q.jins ? f.gender === q.jins || (q.jins !== 'bola' && f.gender === 'uniseks') : f.gender !== 'bola')
  /** Yuz almashganda tanlangan uslub shu yuzga to'g'ri kelmasa, uni olib tashlash kerak. */
  const goes = (yuz: string) => !q.uslub || list.some((f) => f.style === q.uslub && inTab(f) && FACES[yuz].shapes.includes(f.shape))
  const face = (fit: (f: Item) => boolean) => ({ count: list.filter(fit).length, image: list.find((f) => fit(f) && f.image)?.image ?? null })
  return {
    kids: face((f) => f.gender === 'bola'),
    sun: face((f) => f.kind === 'quyosh'),
    styles: Object.values(styles()).map((s) => ({ ...s, ...face((f) => f.style === s.key && inTab(f) && (!q.yuz || FACES[q.yuz].shapes.includes(f.shape))) })).filter((s) => s.count),
    goes,
    sale: list.some((f) => f.old_price > f.price),
  }
}
export const facesFor = (shape: Shape) => Object.entries(FACES).filter(([, f]) => f.shapes.includes(shape)).map(([k]) => k)

/** Shu modelning boshqa ranglari va bo'limi, shakli, uslubi yaqin opravalar. */
export function related(f: Frame, t: T) {
  const every = shelf()
  const rest = every.filter((x) => x.id !== f.id)
  const colors = rest.filter((x) => modelOf(x) === modelOf(f))
  const score = (x: Item) =>
    (x.kind === f.kind ? 4 : 0) + (x.shape === f.shape ? 3 : 0) + (x.style && x.style === f.style ? 2 : 0) + (x.gender === f.gender ? 1 : 0) - Math.abs(x.price - f.price) / Math.max(f.price, 1) - (x.sample ? 1 : 0)
  const similar = rest.filter((x) => x.stock > 0 && !colors.includes(x)).sort((a, b) => score(b) - score(a)).slice(0, 4)
  const family = every.filter((x) => modelOf(x) === modelOf(f)).sort((a, b) => a.id - b.id)
  return { colors: toCards(colors, t), family: toCards(family, t), similar: toCards(similar, t) }
}
