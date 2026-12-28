import { randomBytes } from 'node:crypto'
import { readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { FRAME_DIR, RX_DIR } from './db.ts'

const MAX = 15 * 1024 * 1024
export class ImageError extends Error {}

/** Faylning boshiga qarab haqiqiy rasmligini aniqlaydi: nomi .jpg bo'lgan boshqa fayl o'tmaydi. */
export function isPhoto(b: Buffer) {
  const at = (i: number, s: string) => b.subarray(i, i + s.length).toString('latin1') === s
  return at(0, '\xff\xd8\xff') || at(0, '\x89PNG\r\n\x1a\n') || (at(0, 'RIFF') && at(8, 'WEBP')) || (at(4, 'ftyp') && /^(heic|heix|mif1|msf1|avif)/.test(b.subarray(8, 12).toString('latin1')))
}

/** Katta rasmlar navbat bilan ochiladi: birdan ko'p yuklansa ham xotira to'lib qolmaydi. */
let queue: Promise<unknown> = Promise.resolve()
const inTurn = <T>(fn: () => Promise<T>): Promise<T> => {
  const mine = queue.then(fn, fn)
  queue = mine.catch(() => {})
  return mine
}

async function toWebp(buf: Buffer, size: number) {
  return sharp(buf, { limitInputPixels: 80_000_000 })
    .rotate()
    .resize(size, size, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer()
}

async function read(file: File) {
  if (file.size > MAX) throw new ImageError(`“${file.name}” juda katta. Rasm 15 MB dan oshmasin.`)
  const buf = Buffer.from(await file.arrayBuffer())
  if (!isPhoto(buf)) throw new ImageError(`“${file.name}” ochilmadi. JPG, PNG yoki WEBP rasm yuklang.`)
  return buf
}

/** Oprava rasmini ikki o'lchamda saqlaydi: katta va katalog uchun kichik. */
export async function saveFrameImage(src: File | Buffer): Promise<string> {
  const buf = Buffer.isBuffer(src) ? src : await read(src)
  const name = randomBytes(12).toString('hex')
  try {
    const [big, small] = await inTurn(() => Promise.all([toWebp(buf, 1500), toWebp(buf, 700)]))
    await writeFile(path.join(FRAME_DIR, `${name}.webp`), big)
    await writeFile(path.join(FRAME_DIR, `${name}-s.webp`), small)
  } catch {
    throw new ImageError('Rasm ochilmadi. JPG, PNG yoki WEBP rasm yuklang.')
  }
  return name
}

export async function saveRxImage(file: File): Promise<string> {
  const buf = await read(file)
  const name = randomBytes(16).toString('hex')
  try {
    await writeFile(path.join(RX_DIR, `${name}.webp`), await inTurn(() => toWebp(buf, 2000)))
  } catch {
    throw new ImageError('Retsept rasmi ochilmadi. JPG, PNG yoki WEBP rasm yuklang.')
  }
  return name
}

export const deleteFrameImage = async (n: string) => {
  for (const f of [`${n}.webp`, `${n}-s.webp`]) await rm(path.join(FRAME_DIR, f), { force: true })
}
export const deleteRxImage = (n: string) => rm(path.join(RX_DIR, `${n}.webp`), { force: true })

export async function serveImage(dir: string, name: string, cache: string) {
  if (!/^[a-f0-9]{24,32}(-s)?\.webp$/.test(name)) return new Response('Topilmadi', { status: 404 })
  try {
    const body = await readFile(path.join(dir, name))
    return new Response(new Uint8Array(body), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': cache, 'Content-Security-Policy': `default-src 'none'` } })
  } catch {
    return new Response('Topilmadi', { status: 404 })
  }
}
