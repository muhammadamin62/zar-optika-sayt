import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { FIRST_STYLES, type Color, type Gender, type Kind, type RxMode, type Shape, type Status, type Style } from './const.ts'
import { DATA_DIR, DB_FILE, rescue } from './safe.ts'

export { DATA_DIR }
export const FRAME_DIR = path.join(DATA_DIR, 'rasmlar')
export const RX_DIR = path.join(DATA_DIR, 'retseptlar')

const SCHEMA = `
CREATE TABLE IF NOT EXISTS frames (
  id INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  shape TEXT NOT NULL,
  color TEXT NOT NULL,
  gender TEXT NOT NULL DEFAULT 'uniseks',
  material TEXT NOT NULL DEFAULT '',
  lens_width INTEGER, bridge INTEGER, temple INTEGER,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  description TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  sample INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS frame_images (
  id INTEGER PRIMARY KEY,
  frame_id INTEGER NOT NULL REFERENCES frames(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS frame_images_frame ON frame_images(frame_id, sort);
CREATE TABLE IF NOT EXISTS lenses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  needs_rx INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  sample INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_ru TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'foiz',
  value INTEGER NOT NULL CHECK (value > 0),
  target TEXT NOT NULL,
  target_value TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  banner INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  request_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'yangi',
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  delivery TEXT NOT NULL DEFAULT 'olib',
  address TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  total INTEGER NOT NULL CHECK (total >= 0),
  stock_held INTEGER NOT NULL DEFAULT 0,
  tg_state TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  confirmed_at TEXT
);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status, id);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  frame_id INTEGER REFERENCES frames(id) ON DELETE SET NULL,
  frame_name TEXT NOT NULL,
  frame_price INTEGER NOT NULL,
  lens_name TEXT NOT NULL DEFAULT '',
  lens_price INTEGER NOT NULL DEFAULT 0,
  rx_mode TEXT NOT NULL DEFAULT '',
  rx TEXT NOT NULL DEFAULT '{}',
  rx_file TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS order_items_order ON order_items(order_id);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS payments_order ON payments(order_id);
CREATE TABLE IF NOT EXISTS order_events (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tg_cards (
  chat TEXT NOT NULL,
  msg INTEGER NOT NULL,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  stale INTEGER NOT NULL DEFAULT 0,
  dead INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (chat, msg)
);
CREATE INDEX IF NOT EXISTS tg_cards_order ON tg_cards(order_id);
CREATE TABLE IF NOT EXISTS bot_chats (id TEXT PRIMARY KEY, name TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS calls (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  chat TEXT NOT NULL DEFAULT '',
  msg INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS drafts (
  id INTEGER PRIMARY KEY,
  chat TEXT NOT NULL,
  msg INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS login_codes (
  hash TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  sent INTEGER NOT NULL DEFAULT 0,
  chat TEXT NOT NULL DEFAULT '',
  msg INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS styles (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  label_ru TEXT NOT NULL DEFAULT '',
  hint TEXT NOT NULL DEFAULT '',
  hint_ru TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS guests (phone TEXT PRIMARY KEY, chat TEXT NOT NULL, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS guest_codes (
  id TEXT PRIMARY KEY,
  hash TEXT NOT NULL,
  phone TEXT NOT NULL,
  code TEXT NOT NULL DEFAULT '',
  tries INTEGER NOT NULL DEFAULT 0,
  chat TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'uz',
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS guest_sessions (hash TEXT PRIMARY KEY, phone TEXT NOT NULL, seen_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS orders_phone ON orders(phone, id);
CREATE TABLE IF NOT EXISTS login_fails (who TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS devices (hash TEXT PRIMARY KEY, at INTEGER NOT NULL);
`

const TEXT = `TEXT NOT NULL DEFAULT ''`
const NUMBER = 'INTEGER NOT NULL DEFAULT 0'
const ADDED = [
  ['frames', 'code', TEXT], ['frames', 'old_price', NUMBER], ['frames', 'low_told', NUMBER],
  ['frames', 'kind', `TEXT NOT NULL DEFAULT 'optik'`], ['frames', 'style', TEXT], ['frames', 'top', NUMBER], ['frames', 'name_ru', TEXT], ['frames', 'description_ru', TEXT],
  ['lenses', 'name_ru', TEXT], ['lenses', 'description_ru', TEXT],
  ['orders', 'lang', `TEXT NOT NULL DEFAULT 'uz'`], ['order_items', 'sale', TEXT],
  ['orders', 'customer_chat', TEXT], ['orders', 'told_status', TEXT], ['orders', 'status_at', TEXT],
  ['payments', 'step', TEXT],
  ['sessions', 'created_at', NUMBER], ['sessions', 'seen_at', NUMBER], ['sessions', 'agent', TEXT],
]

const g = globalThis as unknown as { __dokonDb?: DatabaseSync; __tiklandi?: string }
/** Baza ishga tushishda nusxadan tiklangan bo'lsa, shu haqda matn. */
export const rescued = () => g.__tiklandi ?? ''
export const rescueTold = () => { g.__tiklandi = '' }

export function db(): DatabaseSync {
  if (!g.__dokonDb) {
    for (const d of [DATA_DIR, FRAME_DIR, RX_DIR]) mkdirSync(d, { recursive: true })
    g.__tiklandi = rescue()
    if (g.__tiklandi) console.error(g.__tiklandi)
    const d = new DatabaseSync(DB_FILE)
    // synchronous = FULL: tok o'chsa ham, "qabul qilindi" deyilgan buyurtma diskda turadi.
    d.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA trusted_schema = OFF;')
    d.exec(SCHEMA)
    // Eski bazaga keyin qo'shilgan ustunlar.
    for (const [table, col, type] of ADDED)
      if (!d.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get(table, col))
        d.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`)
    if (!d.prepare('SELECT 1 FROM styles LIMIT 1').get())
      Object.entries(FIRST_STYLES).forEach(([key, s], i) => d.prepare('INSERT INTO styles(key, label, hint, sort) VALUES(?, ?, ?, ?)').run(key, s.label, s.hint, i))
    g.__dokonDb = d
  }
  return g.__dokonDb
}

export const all = <T>(sql: string, ...p: SQLInputValue[]): T[] =>
  db().prepare(sql).all(...p).map((r) => ({ ...r }) as T)
export const one = <T>(sql: string, ...p: SQLInputValue[]): T | undefined => all<T>(sql, ...p)[0]
export const run = (sql: string, ...p: SQLInputValue[]) => db().prepare(sql).run(...p)

export function tx<T>(fn: () => T): T {
  db().exec('BEGIN IMMEDIATE')
  try {
    const r = fn()
    db().exec('COMMIT')
    return r
  } catch (e) {
    db().exec('ROLLBACK')
    throw e
  }
}

export const now = () => new Date().toISOString()

export type Frame = {
  id: number; code: string; slug: string; name: string; brand: string; price: number; old_price: number
  shape: Shape; color: Color; gender: Gender; kind: Kind; style: Style | ''; top: number; material: string
  name_ru: string; description_ru: string
  lens_width: number | null; bridge: number | null; temple: number | null
  stock: number; description: string; active: number; sample: number; created_at: string
}
export type FrameCard = Frame & { image: string | null }
export type FrameImage = { id: number; frame_id: number; file: string; sort: number }
export type Lens = {
  id: number; name: string; description: string; name_ru: string; description_ru: string; price: number
  needs_rx: number; active: number; sample: number; sort: number
}
export type Order = {
  id: number; token: string; status: Status; name: string; phone: string
  delivery: 'olib' | 'yetkazish'; address: string; comment: string; admin_note: string
  total: number; stock_held: number; tg_state: string; created_at: string; confirmed_at: string | null
  customer_chat: string; told_status: string; status_at: string; lang: string
}
export type Call = { id: number; name: string; phone: string; topic: string; done: number; chat: string; msg: number; created_at: string }
export type OrderItem = {
  id: number; order_id: number; frame_id: number | null; frame_name: string; frame_price: number
  lens_name: string; lens_price: number; rx_mode: RxMode | ''; rx: string; rx_file: string; sale: string
}

export const orderNo = (id: number) => 1000 + id

export const FRAME_CARD_SQL = `SELECT f.*, (SELECT file FROM frame_images i WHERE i.frame_id = f.id ORDER BY sort, id LIMIT 1) AS image FROM frames f`

export const paidSum = (orderId: number) =>
  one<{ s: number }>('SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE order_id = ?', orderId)!.s

const DEFAULTS = {
  shop_name: 'Ochki do‘koni',
  phone: '',
  tg_username: '',
  address: '',
  work_hours: '',
  delivery_info: 'Yetkazib berish narxi va vaqtini qo‘ng‘iroq paytida kelishamiz.',
  terms:
    'Buyurtma bergach, sizga qo‘ng‘iroq qilib, oprava, linza va retseptni aniqlashtiramiz.\n\n' +
    'Pulning 50 foizi buyurtma tasdiqlangandan keyin oldindan to‘lanadi. Qolgan qismi ko‘zoynak tayyor bo‘lganda to‘lanadi.\n\n' +
    'Linza sizning retseptingiz bo‘yicha kesiladi. Almashtirish va qaytarish shartlarini to‘lovdan oldin qo‘ng‘iroqda aytamiz.',
  banner: '',
  banner_ru: '',
  address_ru: '',
  work_hours_ru: '',
  delivery_info_ru: '',
  terms_ru: '',
  tg_chat_id: '',
  tg_chat_name: '',
  bot_username: '',
  tg_offset: '',
  tg_ask: '',
  tg_daily: '1',
  tg_daily_last: '',
  tg_backup: '0',
  tg_backup_last: '',
  admin_hash: '',
}
export type Settings = typeof DEFAULTS
export const PUBLIC_KEYS = ['shop_name', 'phone', 'tg_username', 'address', 'work_hours', 'delivery_info', 'terms', 'banner', 'banner_ru', 'address_ru', 'work_hours_ru', 'delivery_info_ru', 'terms_ru'] as const

export function settings(): Settings {
  const s: Settings = { ...DEFAULTS }
  for (const r of all<{ key: string; value: string }>('SELECT key, value FROM settings'))
    if (r.key in s) s[r.key as keyof Settings] = r.value
  return s
}
export const setSetting = (key: keyof Settings, value: string) =>
  run('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value)
