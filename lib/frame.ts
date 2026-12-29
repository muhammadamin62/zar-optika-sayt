// Oprava haqidagi hisob-kitoblar. Bazaga bog'liq emas: brauzerda ham, serverda ham ishlaydi.
import { COLORS, GENDERS, KINDS, SHAPES, type Color, type Gender, type Kind, type Shape, type Style } from './const.ts'

/** Kartochka uchun yetarli ma'lumot: brauzerga faqat shu ketadi. */
export type CardData = {
  id: number; slug: string; title: string; price: number; oldPrice: number; off: number
  image: string | null; shape: Shape; color: Color; kind: Kind; stock: number; fresh: boolean; colors: Color[]
}

export const frameTitle = (f: { brand: string; name: string }) => [f.brand, f.name].filter(Boolean).join(' ')
export const discount = (price: number, old: number) => (old > price ? Math.round((1 - price / old) * 100) : 0)

const plain = (s: string) => s.toLowerCase().replace(/[‘’'`ʻʼ]/g, '')
const labels = {
  shape: Object.entries(SHAPES).map(([k, v]) => [k, plain(v)] as const),
  color: Object.entries(COLORS).map(([k, v]) => [k, plain(v.label)] as const),
  gender: Object.entries(GENDERS).map(([k, v]) => [k, plain(v)] as const),
  kind: Object.entries(KINDS).map(([k, v]) => [k, plain(v)] as const),
}
type Named = Record<string, { label: string }>
const styleLabels = (styles: Named) => Object.entries(styles).map(([k, v]) => [k, plain(v.label)] as const)
/** So'z qaysi shakl, rang, uslub yoki bo'limga to'g'ri kelishi: "qora" -> qora, "dumaloq" -> dumaloq. */
export function matchWord(word: string, styles: Named): { shape: Shape[]; color: Color[]; style: Style[]; gender: Gender[]; kind: Kind[] } {
  const w = plain(word)
  const keys = (of: keyof typeof labels) => labels[of].filter(([, l]) => l.includes(w)).map(([k]) => k)
  // Bo'lim va uslub nomi boshidan solishtiriladi: "uchun" yoki "ish" degan bo'lak hamma narsani topib yubormasin.
  const starts = (list: readonly (readonly [string, string])[]) => (w.length > 3 ? list.filter(([, l]) => l.startsWith(w)).map(([k]) => k) : [])
  return { shape: keys('shape') as Shape[], color: keys('color') as Color[], style: starts(styleLabels(styles)), gender: starts(labels.gender) as Gender[], kind: starts(labels.kind) as Kind[] }
}

export type GoodsDraft = {
  name?: string; price?: number; stock?: number; shape?: Shape; color?: Color; gender?: Gender; kind?: Kind; style?: Style
  lens_width?: number; bridge?: number; temple?: number
}
/** Telegramda yozilgan izohni o'qiydi: "Terra Pro 6219 C12, 320 000, 3 ta, jigarrang, oval, 50-17-145". */
export function readGoods(text: string, styles: Named): GoodsDraft {
  const d: GoodsDraft = {}
  const rest: string[] = []
  for (const part of text.split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean)) {
    const size = /^(\d{2})\s*[-–/x\s]\s*(\d{2})\s*[-–/x\s]\s*(\d{3})$/.exec(part)
    const count = /^(\d{1,4})\s*(ta|dona|шт)?$/i.exec(part)
    const sum = /^(\d[\d\s.]*)\s*(ming|k)?\s*(so.?m|sum)?$/i.exec(part)
    const word = plain(part)
    const style = styleLabels(styles).find(([k, l]) => l === word || k === word)?.[0]
    const exact = (of: keyof typeof labels) => labels[of].find(([k, l]) => l === word || k === word)?.[0]
    if (size) [d.lens_width, d.bridge, d.temple] = size.slice(1).map(Number)
    else if (count && Number(count[1]) < 1000) d.stock = Number(count[1])
    else if (sum) {
      const n = Number(sum[1].replace(/\D/g, '')) * (sum[2] ? 1000 : 1)
      if (n >= 1000 && n < 1e10) d.price = n
    } else if (exact('shape')) d.shape = exact('shape') as Shape
    else if (exact('color')) d.color = exact('color') as Color
    else if (exact('gender')) d.gender = exact('gender') as Gender
    else if (style) d.style = style
    else if (exact('kind')) d.kind = exact('kind') as Kind
    else rest.push(part)
  }
  if (rest.length) d.name = rest.join(' ').replace(/\s+/g, ' ').slice(0, 80)
  return d
}
