// Bazani namuna tovarlar bilan to'ldiradi: npm run namuna
import type { Color, Gender, Shape } from '../lib/const.ts'
import { now, one, run } from '../lib/db.ts'
import { frontSvg, sideSvg } from '../lib/frame-art.ts'
import { saveFrameImage } from '../lib/images.ts'

type Row = [name: string, shape: Shape, color: Color, gender: Gender, metal: boolean, w: number, b: number, t: number, price: number, stock: number]
const FRAMES: Row[] = [
  ['Namuna 01', 'dumaloq', 'havana', 'uniseks', false, 48, 21, 145, 420_000, 5],
  ['Namuna 02', 'mushuk', 'qizil', 'ayol', false, 52, 17, 140, 460_000, 3],
  ['Namuna 03', 'aviator', 'tilla', 'uniseks', true, 57, 15, 140, 540_000, 4],
  ['Namuna 04', 'tortburchak', 'qora', 'erkak', false, 54, 18, 145, 380_000, 6],
  ['Namuna 05', 'kvadrat', 'shaffof', 'uniseks', false, 51, 19, 145, 390_000, 4],
  ['Namuna 06', 'oval', 'kumush', 'uniseks', true, 51, 19, 140, 610_000, 2],
  ['Namuna 07', 'kvadrat', 'kok', 'erkak', false, 53, 18, 148, 430_000, 5],
  ['Namuna 08', 'dumaloq', 'tilla', 'ayol', true, 49, 20, 140, 520_000, 0],
  ['Namuna 09', 'mushuk', 'pushti', 'ayol', false, 51, 17, 138, 350_000, 4],
  ['Namuna 10', 'tortburchak', 'yashil', 'uniseks', false, 53, 18, 145, 410_000, 3],
  ['Namuna 11', 'oval', 'qizil', 'bola', false, 44, 15, 125, 240_000, 7],
  ['Namuna 12', 'aviator', 'qora', 'erkak', true, 58, 14, 145, 680_000, 2],
]
const LENSES: [string, string, number, number][] = [
  ['Oddiy linza', 'Yaltirashga qarshi qoplama bilan. Kundalik ko‘zoynak uchun.', 150_000, 1],
  ['Ekran uchun linza', 'Ko‘k nurni kamaytiradigan qoplama. Kompyuter va telefon uchun.', 280_000, 1],
  ['Fotoxrom linza', 'Quyoshda qorayadi, xonada shaffof bo‘ladi.', 450_000, 1],
  ['Yupqa linza 1.67', 'Kuchli retsept uchun: yupqaroq va yengilroq.', 620_000, 1],
  ['Retseptsiz linza', 'Ko‘rishni tuzatmaydi, qoplamasi bor.', 120_000, 0],
]

if (one('SELECT 1 AS x FROM frames') || one('SELECT 1 AS x FROM lenses')) {
  console.log('Bazada tovarlar bor, namuna qo‘shilmadi.')
} else {
  for (const [i, [name, shape, color, gender, metal, w, b, t, price, stock]] of FRAMES.entries()) {
    const opt = { shape, color, metal, lensWidth: w, bridge: b }
    const files = await Promise.all([frontSvg(opt), sideSvg(opt)].map((s) => saveFrameImage(Buffer.from(s))))
    const { lastInsertRowid } = run(
      `INSERT INTO frames(slug, name, price, shape, color, gender, material, lens_width, bridge, temple, stock, description, sample, created_at)
       VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      `namuna-${String(i + 1).padStart(2, '0')}`, name, price, shape, color, gender, metal ? 'Metall' : 'Atsetat', w, b, t, stock,
      'Bu namuna tovar. Admin panelda o‘zingizning opravangiz bilan almashtiring.', now(),
    )
    files.forEach((f, n) => run('INSERT INTO frame_images(frame_id, file, sort) VALUES(?, ?, ?)', lastInsertRowid, f, n))
  }
  LENSES.forEach(([name, desc, price, rx], n) =>
    run('INSERT INTO lenses(name, description, price, needs_rx, sample, sort) VALUES(?, ?, ?, ?, 1, ?)', name, desc, price, rx, n),
  )
  console.log(`Qo‘shildi: ${FRAMES.length} ta oprava, ${LENSES.length} ta linza.`)
}
