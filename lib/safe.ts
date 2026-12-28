// Baza faylining sog'lig'i: tekshirish, zaxira nusxalar ro'yxati va buzilganda o'zi tiklash.
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export const DATA_DIR = process.env.DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), 'data')
export const DB_FILE = path.join(DATA_DIR, 'dokon.db')
export const BACKUPS = path.join(DATA_DIR, 'zaxira')
/** Ikkinchi joy: sayt papkasi o'chib ketsa ham nusxa qoladi. .env.local dagi BACKUP_DIR. */
export const SECOND = process.env.BACKUP_DIR?.trim() ?? ''
export const BACKUP_NAME = /^dokon-(\d{4}-\d\d-\d\d)(?:-(\d{4}))?\.db$/

export type Backup = { file: string; name: string; day: string; time: string }

/** Toshkent vaqti: 2026-12-28-1430. */
export const stamp = (t = Date.now()) => new Date(t + 5 * 3600_000).toISOString().slice(0, 16).replace('T', '-').replace(':', '')

/** Fayl butunmi va ichida do'kon jadvallari bormi. Fayl band yoki ruxsat yo'q bo'lsa, buzilgan deb o'ylamaymiz: xato yuqoriga chiqadi. */
export function sound(file: string, readOnly = true): boolean {
  let d: DatabaseSync | undefined
  try {
    d = new DatabaseSync(file, { readOnly, timeout: 5000 })
    const r = d.prepare('PRAGMA integrity_check(1)').get() as { integrity_check?: string }
    return r.integrity_check === 'ok' && !!d.prepare(`SELECT 1 FROM sqlite_master WHERE name = 'orders'`).get()
  } catch (e) {
    const code = ((e as { errcode?: number }).errcode ?? 0) & 0xff
    if (code === 11 || code === 26) return false // SQLITE_CORRUPT, SQLITE_NOTADB
    throw e
  } finally {
    d?.close()
  }
}

/** Hamma nusxalar, eng yangisi birinchi. */
export function backups(dirs = [BACKUPS, SECOND]): Backup[] {
  const seen = new Map<string, Backup>()
  for (const dir of dirs) {
    if (!dir || !existsSync(dir)) continue
    for (const name of readdirSync(dir)) {
      const m = BACKUP_NAME.exec(name)
      if (m && !seen.has(name)) seen.set(name, { file: path.join(dir, name), name, day: m[1], time: m[2] ?? '0000' })
    }
  }
  return [...seen.values()].sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time))
}

/** Hozirgi faylni chetga olib, o'rniga nusxani qo'yadi. Eski fayl o'chirilmaydi. */
export function putBack(copy: Backup): string {
  const aside = path.join(DATA_DIR, `eski-baza-${stamp()}-${Date.now() % 100000}`)
  for (const tail of ['', '-wal', '-shm'])
    if (existsSync(/*turbopackIgnore: true*/ DB_FILE + tail)) {
      mkdirSync(aside, { recursive: true })
      renameSync(/*turbopackIgnore: true*/ DB_FILE + tail, path.join(aside, `dokon.db${tail}`))
    }
  copyFileSync(copy.file, `${DB_FILE}.tiklanmoqda`)
  renameSync(`${DB_FILE}.tiklanmoqda`, DB_FILE)
  return aside
}

/** Sayt ishga tushayotganda: baza yo'qolgan yoki buzilgan bo'lsa, oxirgi butun nusxadan tiklaydi. Hammasi joyida bo'lsa, bo'sh matn qaytadi. */
export function rescue(): string {
  const there = existsSync(DB_FILE) && statSync(DB_FILE).size > 0
  if (there && sound(DB_FILE, false)) return ''
  const copy = backups().find((b) => sound(b.file))
  if (!copy) {
    if (!there) return '' // yangi do'kon: baza endi yaratiladi
    throw new Error(`Baza fayli buzilgan va butun zaxira nusxa topilmadi: ${DB_FILE}. Faylni o‘chirmang.`)
  }
  putBack(copy)
  return `Baza fayli ${there ? 'buzilgan' : 'yo‘qolgan'} edi. ${copy.day} soat ${copy.time.slice(0, 2)}:${copy.time.slice(2)} dagi nusxadan o‘zi tiklandi. Shu vaqtdan keyingi buyurtmalarni Telegramdan tekshiring.`
}
