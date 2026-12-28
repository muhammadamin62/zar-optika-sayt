import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { all, one, run, settings } from './db.ts'
import { clientIp } from './limit.ts'
import { call, cleanError, esc, token as botToken } from './telegram.ts'

const PROD = process.env.NODE_ENV === 'production'
// __Host- old qo'shimchasi: brauzer bu belgini faqat shu saytdan va faqat himoyalangan ulanishda qabul qiladi.
const NAME = { session: PROD ? '__Host-admin' : 'admin', step: PROD ? '__Host-kirish' : 'kirish', device: PROD ? '__Host-qurilma' : 'qurilma' }
const DAY = 86400_000
const SESSION = 30 * DAY
const IDLE = 14 * DAY
const CODE_LIFE = 5 * 60_000
const CODE_TRIES = 5
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)))

// ---------- Parol ----------
export function hashPassword(p: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${scryptSync(p, salt, 64).toString('hex')}`
}
export function checkPassword(p: string): boolean {
  const saved = settings().admin_hash
  if (saved) {
    const [salt, hash] = saved.split(':')
    return timingSafeEqual(scryptSync(p.slice(0, 200), Buffer.from(salt, 'hex'), 64), Buffer.from(hash, 'hex'))
  }
  // Parol hali admin panelda almashtirilmagan: .env.local dagi boshlang'ich parol ishlaydi.
  const first = process.env.ADMIN_PASSWORD
  return !!first && same(p, first)
}
export function weakPassword(p: string): string {
  if (p.length < 10) return 'Yangi parol kamida 10 ta belgi bo‘lsin.'
  if (new Set(p.toLowerCase()).size < 5 || /^\d+$/.test(p) || /(password|parol|qwerty|12345|admin|optika)/i.test(p)) return 'Bu parolni topish oson. Harf va raqamni aralashtirib, boshqacha parol o‘ylang.'
  return ''
}

// ---------- Cookie va qurilma ----------
async function put(name: string, value: string, ms: number) {
  ;(await cookies()).set(name, value, { httpOnly: true, sameSite: 'lax', secure: PROD, path: '/', expires: new Date(Date.now() + ms) })
}
const read = async (name: string) => (await cookies()).get(name)?.value ?? ''

/** "Chrome, Windows" kabi qisqa nom. */
async function deviceName() {
  const ua = (await headers()).get('user-agent') ?? ''
  const find = (list: [RegExp, string][]) => list.find(([r]) => r.test(ua))?.[1]
  const app = find([[/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/YaBrowser/, 'Yandex'], [/Firefox/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]) ?? 'Brauzer'
  const os = find([[/Windows/, 'Windows'], [/Android/, 'Android'], [/iPhone|iPad/, 'iPhone'], [/Mac OS/, 'Mac'], [/Linux/, 'Linux']])
  return [app, os].filter(Boolean).join(', ')
}

/** Parol ochiq yo'lda ketadigan manzil: https ham emas, shu kompyuterning o'zi ham emas. */
export async function unsafePlace() {
  const h = await headers()
  const host = (h.get('host') ?? '').replace(/:\d+$/, '')
  return PROD && h.get('x-forwarded-proto') !== 'https' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(host)
}

// ---------- Urinishlar cheklovi: bazada turadi, sayt qayta yonsa ham unutilmaydi ----------
const PER_PLACE = { max: 6, ms: 10 * 60_000 }
const STRANGERS = { max: 30, ms: 60 * 60_000 }
const fails = (from: number, who?: string) =>
  one<{ n: number }>(`SELECT COUNT(*) AS n FROM login_fails WHERE at > ? AND ${who ? 'who = ?' : `who NOT LIKE 'q:%'`}`, from, ...(who ? [who] : []))!.n

/** Oldin kirgan qurilma alohida hisoblanadi: begonalar ko'p urinib, egasining o'zini to'sib qo'ya olmaydi. */
async function whoIs() {
  const d = sha(await read(NAME.device))
  const known = !!one('SELECT 1 AS x FROM devices WHERE hash = ?', d)
  return { known, who: known ? `q:${d}` : `ip:${await clientIp()}` }
}
function blocked({ known, who }: { known: boolean; who: string }): string {
  if (fails(Date.now() - PER_PLACE.ms, who) >= PER_PLACE.max) return 'Juda ko‘p urinish. 10 daqiqadan keyin qayta kiring.'
  if (!known && fails(Date.now() - STRANGERS.ms) >= STRANGERS.max) return 'Begona qurilmalardan kirish bir soatga to‘xtatilgan. Oldin kirgan qurilmangizdan kiring yoki birozdan keyin urinib ko‘ring.'
  return ''
}
function failed(who: string) {
  run('DELETE FROM login_fails WHERE at < ?', Date.now() - DAY)
  run('INSERT INTO login_fails(who, at) VALUES(?, ?)', who, Date.now())
  if (fails(Date.now() - STRANGERS.ms) === 10 && !who.startsWith('q:')) void warn('⚠️ Kimdir admin panelga kirishga urinyapti: oxirgi bir soatda 10 marta noto‘g‘ri parol yoki kod yozildi. Sayt uni to‘sib turibdi.')
}

// ---------- Telegram ----------
const OUT = { inline_keyboard: [[{ text: 'Bu men emasman, hammani chiqar', callback_data: 'chiqar:hamma', style: 'danger' }]] }
/** Himoyaga oid xabar egasining chatiga boradi. Bot ulanmagan bo'lsa, jim turadi. */
export async function warn(text: string, chat = settings().tg_chat_id, buttons = false) {
  if (!botToken() || !chat) return
  await call('sendMessage', { chat_id: chat, text, ...(buttons && { reply_markup: OUT }) }).catch((e) => console.error('Himoya xabari ketmadi:', cleanError(e)))
}

// ---------- Kirish: parol, keyin Telegramga kelgan kod ----------
type Code = { hash: string; code: string; tries: number; sent: number; chat: string; msg: number; expires_at: number }
/** Kod kutilyaptimi. sent = 0 bo'lsa, kod Telegramga bormagan. */
export async function waitingCode(): Promise<{ sent: boolean } | null> {
  const c = one<Code>('SELECT * FROM login_codes WHERE hash = ? AND expires_at > ?', sha(await read(NAME.step)), Date.now())
  return c ? { sent: !!c.sent } : null
}

export async function login(password: string): Promise<{ error?: string; done?: boolean }> {
  if (await unsafePlace()) return { error: 'Bu manzildan kirib bo‘lmaydi: parol yo‘lda o‘g‘irlanishi mumkin.' }
  const me = await whoIs()
  const stop = blocked(me)
  if (stop) return { error: stop }
  if (!checkPassword(password)) { failed(me.who); return { error: 'Parol noto‘g‘ri.' } }
  const chat = settings().tg_chat_id
  if (!botToken() || !chat) { await startSession(); return { done: true } } // bot ulanmagan: hozircha faqat parol

  const [key, code] = [randomBytes(32).toString('base64url'), String(randomInt(0, 1_000_000)).padStart(6, '0')]
  run('DELETE FROM login_codes WHERE expires_at < ?', Date.now())
  run('INSERT INTO login_codes(hash, code, chat, expires_at) VALUES(?, ?, ?, ?)', sha(key), sha(key + code), chat, Date.now() + CODE_LIFE)
  await put(NAME.step, key, CODE_LIFE)
  try {
    const m = await call<{ message_id: number }>('sendMessage', {
      chat_id: chat, parse_mode: 'HTML',
      text: `🔐 Admin panelga kirish kodi: <code>${code}</code>\n\nQurilma: ${esc(await deviceName())}. Kod 5 daqiqa ishlaydi.\nSiz kirmayotgan bo‘lsangiz, kodni hech kimga aytmang va parolni almashtiring.`,
    })
    run('UPDATE login_codes SET sent = 1, msg = ? WHERE hash = ?', m.message_id, sha(key))
  } catch (e) {
    console.error('Kirish kodi ketmadi:', cleanError(e))
  }
  return {}
}

export async function enterCode(text: string): Promise<{ error?: string; again?: boolean }> {
  const key = await read(NAME.step)
  const me = await whoIs()
  const stop = blocked(me)
  if (stop) return { error: stop }
  const c = one<Code>('SELECT * FROM login_codes WHERE hash = ? AND expires_at > ?', sha(key), Date.now())
  if (!c) return { again: true }
  const code = text.replace(/\D/g, '')
  // Zaxira kod: `npm run kod` buyrug'i kompyuterning o'zida beradi, internet yo'q paytda kerak bo'ladi.
  const spare = code.length === 8 && !!run('DELETE FROM login_codes WHERE hash = ? AND expires_at > ?', `zaxira:${sha(code)}`, Date.now()).changes
  if (!spare && !(code.length === 6 && same(c.code, sha(key + code)))) {
    failed(me.who)
    if (c.tries + 1 >= CODE_TRIES) { run('DELETE FROM login_codes WHERE hash = ?', c.hash); return { again: true } }
    run('UPDATE login_codes SET tries = tries + 1 WHERE hash = ?', c.hash)
    return { error: 'Kod noto‘g‘ri. Telegramdagi oxirgi xabarga qarang.' }
  }
  run('DELETE FROM login_codes WHERE hash = ?', c.hash)
  await startSession()
  if (c.msg) void call('editMessageText', { chat_id: c.chat, message_id: c.msg, text: `✅ Admin panelga kirildi. Qurilma: ${await deviceName()}.`, reply_markup: OUT }).catch(() => {})
  return {}
}
export async function cancelLogin() {
  run('DELETE FROM login_codes WHERE hash = ?', sha(await read(NAME.step)))
  ;(await cookies()).delete({ name: NAME.step, path: '/', secure: PROD })
}

// ---------- Kirgan qurilmalar ----------
export async function startSession() {
  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  run('DELETE FROM sessions WHERE expires_at < ? OR seen_at < ?', now, now - IDLE)
  run('INSERT INTO sessions(hash, expires_at, created_at, seen_at, agent) VALUES(?, ?, ?, ?, ?)', sha(token), now + SESSION, now, now, await deviceName())
  await put(NAME.session, token, SESSION)
  ;(await cookies()).delete({ name: NAME.step, path: '/', secure: PROD })
  if (!(await whoIs()).known) {
    const d = randomBytes(24).toString('base64url')
    run('INSERT INTO devices(hash, at) VALUES(?, ?)', sha(d), now)
    run('DELETE FROM devices WHERE hash NOT IN (SELECT hash FROM devices ORDER BY at DESC LIMIT 20)')
    await put(NAME.device, d, 365 * DAY)
  }
}
export async function endSession() {
  run('DELETE FROM sessions WHERE hash = ?', sha(await read(NAME.session)))
  ;(await cookies()).delete({ name: NAME.session, path: '/', secure: PROD })
}
/** Hamma qurilmadan chiqaradi. `except`: shu brauzer qoladi. */
export async function endOthers() {
  return Number(run('DELETE FROM sessions WHERE hash <> ?', sha(await read(NAME.session))).changes)
}
export async function sessions() {
  const me = sha(await read(NAME.session))
  return all<{ hash: string; agent: string; seen_at: number }>('SELECT hash, agent, seen_at FROM sessions WHERE expires_at > ? AND seen_at > ? ORDER BY seen_at DESC', Date.now(), Date.now() - IDLE)
    .map((s) => ({ agent: s.agent || 'Noma’lum qurilma', seen: s.seen_at, me: s.hash === me }))
}

export async function isAdmin() {
  const t = await read(NAME.session)
  if (!t) return false
  const now = Date.now()
  const s = one<{ hash: string; seen_at: number }>('SELECT hash, seen_at FROM sessions WHERE hash = ? AND expires_at > ? AND seen_at > ?', sha(t), now, now - IDLE)
  if (s && now - s.seen_at > 5 * 60_000) run('UPDATE sessions SET seen_at = ? WHERE hash = ?', now, s.hash)
  return !!s
}

/** Har bir admin sahifasi va har bir admin amalida birinchi qator. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect('/admin/kirish')
}
