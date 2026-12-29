// Zaxira nusxa: baza o'zgarsa har 15 daqiqada, rasmlar esa bir daqiqa ichida. Har bir nusxa yozilgach tekshiriladi.
import { constants, copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { gzipSync } from 'node:zlib'
import { all, db, FRAME_DIR, one, RX_DIR } from './db.ts'
import { BACKUP_NAME, BACKUPS, backups, SECOND, sound, stamp, type Backup } from './safe.ts'

const EVERY = 15 * 60_000
const KEEP = { last: 24, hours: 48, days: 30, months: 12 }
const PLACES = [BACKUPS, SECOND].filter(Boolean)
const IMAGES = [FRAME_DIR, RX_DIR]

type State = { key: string; at: number; error: string }
const g = globalThis as unknown as { __zaxira?: State }
const state = () => (g.__zaxira ??= { key: '', at: 0, error: '' })

/** Oxirgi nusxadan beri bazaga biror narsa yozilganmi (boshqa dasturdan yozilgani ham hisob). */
const mark = () => `${one<{ n: number }>('SELECT total_changes() AS n')!.n}:${one<{ data_version: number }>('PRAGMA data_version')!.data_version}`

/** Qaysi nusxalar endi kerak emas: oxirgi 24 tasi, keyin 48 soat, 30 kun va 12 oyning bittadan nusxasi qoladi. */
export function expired(list: Backup[]): Backup[] {
  const keep = new Set(list.slice(0, KEEP.last))
  const last = (group: (b: Backup) => string, max: number) => {
    const seen = new Set<string>()
    for (const b of list) if (!seen.has(group(b)) && seen.size < max) { seen.add(group(b)); keep.add(b) }
  }
  last((b) => b.day + b.time.slice(0, 2), KEEP.hours)
  last((b) => b.day, KEEP.days)
  last((b) => b.day.slice(0, 7), KEEP.months)
  return list.filter((b) => !keep.has(b))
}

/** Rasmlar hech qachon o'zgarmaydi, shuning uchun faqat yangilari qo'shiladi. Shu diskning o'zida joy ham egallamaydi. */
function mirror(place: string, link: boolean) {
  for (const from of IMAGES) {
    const to = path.join(place, path.basename(from))
    mkdirSync(to, { recursive: true })
    const have = new Set(readdirSync(to))
    for (const f of readdirSync(from)) {
      if (have.has(f) || !f.endsWith('.webp')) continue
      const [a, b] = [path.join(from, f), path.join(to, f)]
      if (link) try { linkSync(a, b); continue } catch {} // boshqa disk yoki fayl tizimi: oddiy nusxa olamiz
      copyFileSync(a, `${b}.qism`)
      renameSync(`${b}.qism`, b)
    }
  }
}

/** Bazada yozilgan, lekin papkadan yo'qolgan rasmlarni nusxadan qaytaradi. */
export function healImages(): number {
  const need: [string, string][] = [
    ...all<{ f: string }>('SELECT file AS f FROM frame_images').flatMap(({ f }): [string, string][] => [[FRAME_DIR, `${f}.webp`], [FRAME_DIR, `${f}-s.webp`]]),
    ...all<{ f: string }>(`SELECT rx_file AS f FROM order_items WHERE rx_file <> ''`).map(({ f }): [string, string] => [RX_DIR, `${f}.webp`]),
  ]
  let n = 0
  for (const [dir, f] of need) {
    if (existsSync(path.join(dir, f))) continue
    const copy = PLACES.map((p) => path.join(p, path.basename(dir), f)).find((p) => existsSync(p))
    if (copy) { copyFileSync(copy, path.join(dir, f), constants.COPYFILE_EXCL); n++ }
  }
  return n
}

/** Hozirning o'zida nusxa oladi. */
export function snapshot(): string {
  const s = state()
  const key = mark()
  mkdirSync(BACKUPS, { recursive: true })
  const name = `dokon-${stamp()}.db`
  const file = path.join(BACKUPS, name)
  const part = `${file}.yozilmoqda`
  rmSync(part, { force: true })
  db().prepare('VACUUM INTO ?').run(part)
  if (!sound(part)) throw new Error('Yozilgan nusxa tekshiruvdan o‘tmadi')
  renameSync(part, file) // chala nusxa hech qachon tayyor nusxa nomida qolmaydi
  s.key = key
  s.at = Date.now()
  if (SECOND) {
    mkdirSync(SECOND, { recursive: true })
    copyFileSync(file, `${path.join(SECOND, name)}.yozilmoqda`)
    renameSync(`${path.join(SECOND, name)}.yozilmoqda`, path.join(SECOND, name))
    mirror(SECOND, false)
  }
  for (const place of PLACES) for (const b of expired(backups([place]))) if (BACKUP_NAME.test(b.name)) rmSync(b.file, { force: true })
  return file
}

/** Har daqiqada chaqiriladi, kerak bo'lsagina ishlaydi. */
export function backupJob() {
  const s = state()
  mirror(BACKUPS, true)
  const newest = backups([BACKUPS])[0]
  if (!s.at && newest) s.at = Date.parse(`${newest.day}T${newest.time.slice(0, 2)}:${newest.time.slice(2)}:00+05:00`)
  if (newest && (Date.now() - s.at < EVERY || s.key === mark())) return
  try {
    snapshot()
    s.error = ''
  } catch (e) {
    s.error = (e as Error).message
    s.at = Date.now() - EVERY + 5 * 60_000 // 5 daqiqadan keyin qayta urinadi
    throw e
  }
}

export const backupState = () => {
  const list = backups([BACKUPS])
  return { last: list[0] ?? null, count: list.length, second: SECOND, error: state().error }
}

/** Egasiga beriladigan nusxa: ichida parol va kirgan qurilmalar bo'lmaydi. */
export function ownerCopy(): { name: string; body: Buffer } {
  const dir = mkdtempSync(path.join(tmpdir(), 'dokon-'))
  const file = path.join(dir, 'nusxa.db')
  try {
    db().prepare('VACUUM INTO ?').run(file)
    const d = new DatabaseSync(file)
    try {
      d.exec(`DELETE FROM sessions; DELETE FROM login_codes; DELETE FROM login_fails; DELETE FROM devices; DELETE FROM guest_sessions; DELETE FROM guest_codes; DELETE FROM settings WHERE key = 'admin_hash'; VACUUM;`)
    } finally { d.close() }
    return { name: `dokon-${stamp()}.db.gz`, body: gzipSync(readFileSync(file)) }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
