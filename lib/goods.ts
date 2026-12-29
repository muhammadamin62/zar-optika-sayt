// Tovar ustidagi amallar. Admin panel ham, Telegram bot ham shu qoidalar bilan ishlaydi.
import { GENDERS, has, KINDS, money, slugify, type Color, type Gender, type Kind, type Shape, type Style } from './const.ts'
import { all, FRAME_CARD_SQL, now, one, run, tx, type Frame, type FrameCard } from './db.ts'
import { frameTitle } from './frame.ts'
import { deleteFrameImage, saveFrameImage } from './images.ts'
import { Stop } from './orders.ts'
import { styles } from './styles.ts'

export type FrameInput = {
  name: string; brand: string; code: string; price: number; old_price: number; stock: number
  shape: Shape; color: Color; gender: Gender; kind: Kind; style: Style | ''; material: string; description: string; active: number
  name_ru: string; description_ru: string
  lens_width: number | null; bridge: number | null; temple: number | null
}
const COLS = ['name', 'brand', 'code', 'price', 'old_price', 'stock', 'shape', 'color', 'gender', 'kind', 'style', 'name_ru', 'description_ru', 'material', 'description', 'active', 'lens_width', 'bridge', 'temple'] as const

export function getFrame(id: number): FrameCard {
  const f = one<FrameCard>(`${FRAME_CARD_SQL} WHERE f.id = ?`, id)
  if (!f) throw new Stop('Oprava topilmadi.')
  return f
}

/** Opravani rasmlari bilan birga saqlaydi. Xato chiqsa, yuklangan rasmlar ham qolmaydi. */
export async function writeFrame(id: number | null, v: FrameInput, photos: (File | Buffer)[]): Promise<number> {
  if (v.old_price && v.old_price <= v.price) throw new Stop('Eski narx hozirgi narxdan katta bo‘lsin. Chegirma bo‘lmasa, bo‘sh qoldiring.')
  if (v.code && one('SELECT 1 AS x FROM frames WHERE code = ? COLLATE NOCASE AND id <> ?', v.code, id ?? 0)) throw new Stop(`“${v.code}” kodi boshqa opravada bor.`)
  const saved: string[] = []
  try {
    for (const p of photos) saved.push(await saveFrameImage(p))
    return tx(() => {
      const values = COLS.map((c) => v[c])
      let fid = id ?? 0
      if (fid) {
        // Tugaganini egasi o'zi yozsa, bot bu haqda qayta xabar bermaydi.
        if (!run(`UPDATE frames SET ${COLS.map((c) => `${c} = ?`).join(', ')}, sample = 0, low_told = ? WHERE id = ?`, ...values, v.stock ? 0 : 1, fid).changes) throw new Stop('Oprava topilmadi.')
      } else {
        fid = Number(run(`INSERT INTO frames(${COLS.join(', ')}, low_told, slug, created_at) VALUES(${COLS.map(() => '?').join(', ')}, ?, ?, ?)`,
          ...values, v.stock ? 0 : 1, crypto.randomUUID(), now()).lastInsertRowid)
        run('UPDATE frames SET slug = ? WHERE id = ?', `${slugify(frameTitle(v))}-${fid}`, fid)
      }
      const last = one<{ m: number }>('SELECT COALESCE(MAX(sort), -1) AS m FROM frame_images WHERE frame_id = ?', fid)!.m
      saved.forEach((s, i) => run('INSERT INTO frame_images(frame_id, file, sort) VALUES(?, ?, ?)', fid, s, last + 1 + i))
      return fid
    })
  } catch (e) {
    await Promise.all(saved.map(deleteFrameImage))
    throw e
  }
}

export function changeStock(id: number, by: 1 | -1): string {
  const f = getFrame(id)
  if (!run('UPDATE frames SET stock = stock + ?, low_told = CASE WHEN stock + ? = 0 THEN 1 ELSE 0 END WHERE id = ? AND stock + ? >= 0', by, by, id, by).changes)
    throw new Stop('Omborda bu oprava qolmagan.')
  return `${frameTitle(f)}: omborda ${getFrame(id).stock} ta.`
}
export function setPrice(id: number, price: number): string {
  const f = getFrame(id)
  if (!(price >= 1000)) throw new Stop('Narxni to‘liq yozing, masalan 320000.')
  // Narx eski narxga yetsa yoki oshsa, chegirma tugagan hisoblanadi.
  run('UPDATE frames SET price = ?, old_price = CASE WHEN old_price > ? THEN old_price ELSE 0 END WHERE id = ?', price, price, id)
  return `${frameTitle(f)}: ${money(f.price)} o‘rniga ${money(price)}.`
}
export function toggleFrame(id: number): string {
  const f = getFrame(id)
  run('UPDATE frames SET active = 1 - active WHERE id = ?', id)
  return `${frameTitle(f)}: ${f.active ? 'saytdan yashirildi' : 'saytda ko‘rinadi'}.`
}

// ---------- Bir nechta opravani birdan o'zgartirish ----------
export const BULK = {
  chegirma: 'Chegirma berish', narx: 'Narxini qo‘yish, so‘m', foiz: 'Narxini foizga o‘zgartirish', qoldiq: 'Qoldig‘ini qo‘yish',
  tur: 'Bo‘limini o‘zgartirish', kim: 'Kim uchunligini o‘zgartirish', uslub: 'Uslubini o‘zgartirish',
  korsat: 'Saytda ko‘rsatish', yashir: 'Saytdan yashirish', vitrina: 'Bosh sahifa vitrinasiga chiqarish',
} as const
export type BulkOp = Exclude<keyof typeof BULK, 'chegirma'>

export function bulkFrames(ids: number[], op: BulkOp, value: string): string {
  if (!ids.length) throw new Stop('Avval opravalarni belgilang.')
  const n = Number(value.replace(/[\s\u00a0]/g, '').replace('−', '-').replace('%', '') || NaN)
  const each = (sql: string, ...args: (string | number)[]) => ids.reduce((s, id) => s + Number(run(`UPDATE frames SET ${sql} WHERE id = ?`, ...args, id).changes), 0)
  const done = tx(() => {
    switch (op) {
      case 'narx':
        if (!(Number.isInteger(n) && n >= 1000 && n < 1e10)) throw new Stop('Narxni to‘liq yozing, masalan 150000.')
        return each('price = ?, old_price = CASE WHEN old_price > ? THEN old_price ELSE 0 END', n, n)
      case 'foiz': {
        if (!(n >= -90 && n <= 300 && n !== 0)) throw new Stop('Foizni yozing: arzonlashtirish uchun −10, oshirish uchun 10.')
        const k = 1 + n / 100
        return each('price = MAX(1000, CAST(ROUND(price * ? / 1000.0) AS INTEGER) * 1000), old_price = 0', k)
      }
      case 'qoldiq':
        if (!(Number.isInteger(n) && n >= 0 && n < 100_000)) throw new Stop('Nechta borligini yozing, yo‘q bo‘lsa 0.')
        return each('stock = ?, low_told = ?', n, n ? 0 : 1)
      case 'tur': if (!has(KINDS, value)) throw new Stop('Bo‘limni tanlang.'); return each('kind = ?', value)
      case 'kim': if (!has(GENDERS, value)) throw new Stop('Kim uchunligini tanlang.'); return each('gender = ?', value)
      case 'uslub': if (!has(styles(), value)) throw new Stop('Uslubni tanlang.'); return each('style = ?', value)
      case 'korsat': return each('active = 1')
      case 'yashir': return each('active = 0')
      case 'vitrina': run('UPDATE frames SET top = 0'); return each('top = 1')
      default: throw new Stop('Nima qilishni tanlang.')
    }
  })
  return `${done} ta oprava o‘zgardi.`
}

/** Sotuv sababli tugagan, lekin egasiga hali aytilmagan opravalar. */
export function newlySoldOut(): Frame[] {
  run('UPDATE frames SET low_told = 0 WHERE low_told = 1 AND stock > 0')
  return all<Frame>('SELECT * FROM frames WHERE stock = 0 AND low_told = 0 AND active = 1 AND sample = 0')
}
export const markSoldOutTold = (id: number) => run('UPDATE frames SET low_told = 1 WHERE id = ?', id)
/** Tugagan va bittadan qolgan opravalar. */
export const lowStock = () => all<FrameCard>(`${FRAME_CARD_SQL} WHERE f.stock <= 1 AND f.active = 1 AND f.sample = 0 ORDER BY f.stock, f.name`)
