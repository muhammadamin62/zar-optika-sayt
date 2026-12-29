// tovarlar papkasidagi jadval va rasmlarni saytga yuklaydi.
//   npm run tovarlar               faqat tekshiradi, hech narsa yozmaydi
//   npm run tovarlar -- --yukla    yuklaydi
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import readExcel from 'read-excel-file/node'
import { COLORS, GENDERS, KINDS, money, SHAPES, slugify } from '../lib/const.ts'
import { now, one, run, tx } from '../lib/db.ts'
import { deleteFrameImage, saveFrameImage } from '../lib/images.ts'
import { styles } from '../lib/styles.ts'

const DIR = process.env.TOVARLAR_DIR || 'tovarlar'
const WRITE = process.argv.includes('--yukla')
const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/[‘’'`ʻʼ*]/g, '').replace(/\s+/g, ' ').trim()
const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
const number = (v: unknown) => {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0 ? v : null
  const s = String(v ?? '').replace(/so.?m|sum/i, '').replace(/[\s\u00a0.,]/g, '')
  return /^\d{1,10}$/.test(s) ? Number(s) : null
}
const pick = (of: Record<string, string | { label: string }>, v: unknown) =>
  Object.entries(of).find(([k, l]) => norm(v) === k || norm(v) === norm(typeof l === 'string' ? l : l.label))?.[0]

type Row = { line: number; get: (h: string) => unknown }
function rows(data: unknown[][]): Row[] {
  const head = data[0]?.map(norm) ?? []
  return data.slice(1).flatMap((r, i) =>
    r.some((c) => String(c ?? '').trim()) ? [{ line: i + 2, get: (h: string) => r[head.findIndex((x) => x.startsWith(h))] }] : [])
}

const problems: string[] = []
const notes: string[] = []

let sheets: { sheet: string; data: unknown[][] }[] = []
try {
  sheets = (await readExcel(readFileSync(path.join(DIR, 'narxlar.xlsx')))) as unknown as typeof sheets
} catch (e) {
  console.log(`narxlar.xlsx o‘qilmadi. Excelda ochiq bo‘lsa, saqlab yoping. (${(e as Error).message})`)
  process.exit(1)
}
const sheet = (n: string) => rows(sheets.find((s) => norm(s.sheet) === n)?.data ?? [])

// ---------- Jadval ----------
type Good = {
  code: string; name: string; brand: string; price: number; old: number; stock: number; shape: string; color: string; gender: string; kind: string; style: string; name_ru: string; description_ru: string
  material: string; size: (number | null)[]; description: string; photos: string[]
}
const goods: Good[] = []
const seen = new Set<string>()
const known = new Set<string>()
for (const r of sheet('opravalar')) {
  const code = text(r.get('kod'), 40)
  if (norm(code) === 'namuna') continue
  if (code) known.add(norm(code))
  const bad: string[] = []
  const name = text(r.get('nomi'), 80)
  const price = number(r.get('narxi'))
  const old = norm(r.get('eski narxi')) ? number(r.get('eski narxi')) : 0
  const stock = number(r.get('nechta'))
  const shape = pick(SHAPES, r.get('shakli'))
  const color = pick(COLORS, r.get('rangi'))
  const g = r.get('kim uchun')
  const gender = norm(g) ? pick(GENDERS, g) : 'uniseks'
  const [k, st] = [r.get('bolim'), r.get('uslub')]
  const kind = norm(k) ? (norm(k).startsWith('quyosh') ? 'quyosh' : pick(KINDS, k)) : 'optik'
  const style = norm(st) ? pick(styles(), st) : ''
  const size = norm(r.get('olchami')).match(/^(\d{2})\D+(\d{1,2})\D+(\d{2,3})$/)?.slice(1).map(Number)
  if (!code) bad.push('kod yo‘q')
  else if (seen.has(norm(code))) bad.push('bu kod yuqorida ham bor')
  if (!name) bad.push('nomi yo‘q')
  if (!price) bad.push('narxi yo‘q yoki raqam emas')
  else if (price < 20_000) bad.push(`narxi ${money(price)} chiqyapti, to‘liq yozing, masalan 420000`)
  if (old === null || (old && price && old <= price)) bad.push('eski narxi hozirgi narxidan katta bo‘lsin')
  if (stock === null) bad.push('nechtaligi yozilmagan')
  if (!shape) bad.push(norm(r.get('shakli')) ? `“${r.get('shakli')}” degan shakl yo‘q` : 'shakli bo‘sh')
  if (!color) bad.push(norm(r.get('rangi')) ? `“${r.get('rangi')}” degan rang yo‘q` : 'rangi bo‘sh')
  if (!gender) bad.push(`kim uchun: “${g}” tushunarsiz`)
  if (!kind) bad.push(`bo‘lim: “${k}” tushunarsiz`)
  if (style === undefined) bad.push(`uslub: “${st}” tushunarsiz`)
  if (norm(r.get('olchami')) && (!size || size[0] < 30 || size[0] > 75 || size[1] < 8 || size[1] > 35 || size[2] < 80 || size[2] > 170))
    bad.push(`o‘lcham “${r.get('olchami')}” noto‘g‘ri, 52-18-140 kabi yozing`)
  if (code) seen.add(norm(code))
  if (bad.length) { problems.push(`${r.line}-qator${code ? ` (${code})` : ''}: ${bad.join(', ')}`); continue }
  goods.push({
    code, name, brand: text(r.get('brend'), 60), price: price!, old: old ?? 0, stock: stock!, shape: shape!, color: color!, gender: gender!, kind: kind!, style: style!, name_ru: text(r.get('ruscha nomi'), 80), description_ru: text(r.get('ruscha tavsif'), 2000),
    material: text(r.get('materiali'), 60), size: size ?? [null, null, null], description: text(r.get('tavsif'), 2000), photos: [],
  })
}
const lenses = sheet('linzalar').flatMap((r) => {
  const name = text(r.get('nomi'), 80)
  if (norm(name).startsWith('namuna')) return []
  const price = number(r.get('juftining narxi'))
  if (!name || price === null) { problems.push(`Linzalar, ${r.line}-qator: ${name ? 'narxi raqam emas' : 'nomi yo‘q'}`); return [] }
  return [{ name, price, description: text(r.get('tushuntirish'), 300), rx: norm(r.get('retsept')).startsWith('yo') ? 0 : 1 }]
})

// ---------- Rasmlar: "101" papkasi ichida yoki 101-1.jpg ko'rinishida ----------
const byCode = new Map(goods.map((g) => [norm(g.code), g]))
const codes = [...known].sort((a, b) => b.length - a.length)
const root = path.join(DIR, 'rasmlar')
let heic = 0
const lost: string[] = []
for (const e of readdirSync(root, { withFileTypes: true, recursive: true })) {
  if (!e.isFile() || /^(\.|~\$|thumbs\.db|desktop\.ini)/i.test(e.name)) continue
  const file = path.join(e.parentPath, e.name)
  const rel = path.relative(root, file)
  if (/\.(heic|heif)$/i.test(e.name)) { heic++; continue }
  if (!/\.(jpe?g|png|webp)$/i.test(e.name)) { notes.push(`${rel}: rasm emas, o‘tkazildi`); continue }
  const folder = rel.includes(path.sep) ? norm(rel.split(path.sep)[0]) : ''
  const base = norm(path.parse(e.name).name)
  const code = codes.find((c) => (folder ? folder === c : base === c || (base.startsWith(c) && /^[-_ (.]/.test(base.slice(c.length)))))
  if (!code) lost.push(rel)
  else byCode.get(code)?.photos.push(file)
}
for (const g of goods) {
  g.photos.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  if (!g.photos.length) notes.push(`${g.code}: rasmi yo‘q`)
  if (g.photos.length > 8) { notes.push(`${g.code}: ${g.photos.length} ta rasm, birinchi 8 tasi olinadi`); g.photos.length = 8 }
}
if (heic) notes.push(`${heic} ta iPhone rasmi (HEIC). Sayt ularni o‘qimaydi, JPG kerak.`)
if (lost.length) notes.push(`Kodi topilmagan ${lost.length} ta rasm: ${lost.slice(0, 8).join(', ')}${lost.length > 8 ? '…' : ''}`)

const print = (title: string, list: string[]) => list.length && console.log(`\n${title}\n${list.map((l) => `  - ${l}`).join('\n')}`)
console.log(`Tayyor: ${goods.length} ta oprava, ${goods.reduce((s, g) => s + g.photos.length, 0)} ta rasm, ${lenses.length} ta linza.`)
print('Yuklanmaydi, tuzatish kerak:', problems)
print('E’tibor bering:', notes)
if (!WRITE) { console.log('\nBu tekshiruv edi, saytga hech narsa yozilmadi.'); process.exit(0) }

// ---------- Yuklash ----------
let added = 0, updated = 0, pics = 0
const failed: string[] = []
// Saytda oxirgi qo'shilgani birinchi turadi: teskari yuklasak, tartib jadvaldagidek chiqadi.
for (const g of [...goods].reverse()) {
  const old = one<{ id: number; n: number }>('SELECT id, (SELECT COUNT(*) FROM frame_images i WHERE i.frame_id = f.id) AS n FROM frames f WHERE code = ? COLLATE NOCASE', g.code)
  const saved: string[] = []
  try {
    if (!old?.n) for (const p of g.photos) {
      try { saved.push(await saveFrameImage(readFileSync(p))) } catch { failed.push(`${path.relative(root, p)}: rasm ochilmadi`) }
    }
    tx(() => {
      const v = [g.name, g.brand, g.price, g.old, g.shape, g.color, g.gender, g.kind, g.style, g.name_ru, g.description_ru, g.material, ...g.size, g.description]
      let id = old?.id
      // Bor tovarda qoldiqqa tegmaymiz: sotilganlari qaytib qo'shilib ketmasin.
      if (id) run('UPDATE frames SET name=?, brand=?, price=?, old_price=?, shape=?, color=?, gender=?, kind=?, style=?, name_ru=?, description_ru=?, material=?, lens_width=?, bridge=?, temple=?, description=? WHERE id=?', ...v, id)
      else {
        id = Number(run(`INSERT INTO frames(name, brand, price, old_price, shape, color, gender, kind, style, name_ru, description_ru, material, lens_width, bridge, temple, description, stock, code, slug, created_at)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, ...v, g.stock, g.code, crypto.randomUUID(), now()).lastInsertRowid)
        run('UPDATE frames SET slug = ? WHERE id = ?', `${slugify(`${g.brand} ${g.name}`)}-${id}`, id)
      }
      saved.forEach((f, i) => run('INSERT INTO frame_images(frame_id, file, sort) VALUES(?, ?, ?)', id!, f, i))
    })
    if (old) updated++
    else added++
    pics += saved.length
  } catch (e) {
    await Promise.all(saved.map(deleteFrameImage))
    failed.push(`${g.code}: ${(e as Error).message}`)
  }
}
tx(() => lenses.forEach((l) => {
  const old = one<{ id: number }>('SELECT id FROM lenses WHERE name = ? AND sample = 0', l.name)
  if (old) run('UPDATE lenses SET price=?, description=?, needs_rx=? WHERE id=?', l.price, l.description, l.rx, old.id)
  else run('INSERT INTO lenses(name, price, description, needs_rx, sort) VALUES(?,?,?,?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM lenses))', l.name, l.price, l.description, l.rx)
}))
print('Yuklanmadi:', failed)
console.log(`\nSaytda: ${added} ta yangi oprava, ${updated} tasi yangilandi, ${pics} ta rasm, ${lenses.length} ta linza.${updated ? ' Yangilangan tovarlarda qoldiq o‘zgarmadi.' : ''}`)
