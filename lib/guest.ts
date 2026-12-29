// Xaridorning shaxsiy sahifasi: telefon raqami bilan kiradi va shu raqamga berilgan hamma buyurtmani ko'radi.
// Raqamni bilishning o'zi yetmaydi: buyurtmada manzil va retsept bor. Raqam egasi ekani Telegram kodi bilan bir marta tasdiqlanadi.
import { createHash, randomBytes, randomInt } from 'node:crypto'
import { cookies } from 'next/headers'
import { all, now, one, run, settings, tx, type Order } from './db.ts'
import { phoneNorm } from './const.ts'
import { botHasToken, call, cleanError, esc } from './telegram.ts'
import { tOf } from './til-server.ts'

const PROD = process.env.NODE_ENV === 'production'
const NAME = { session: PROD ? '__Host-mijoz' : 'mijoz', step: PROD ? '__Host-mijoz-kod' : 'mijoz-kod' }
const MIN = 60_000
const SESSION = 180 * 86400_000
const CODE_LIFE = 10 * MIN
const OWNER_LIFE = 30 * MIN
const TRIES = 5
export const START = 'kirish-'

type Code = { id: string; hash: string; phone: string; code: string; tries: number; chat: string; lang: string; expires_at: number }
const sha = (s: string) => createHash('sha256').update(s).digest('hex')
const read = async (name: string) => (await cookies()).get(name)?.value ?? ''
const put = async (name: string, value: string, ms: number) =>
  void (await cookies()).set(name, value, { httpOnly: true, sameSite: 'lax', secure: PROD, path: '/', expires: new Date(Date.now() + ms) })
const drop = async (name: string) => void (await cookies()).delete({ name, path: '/', secure: PROD })

// ---------- Kirgan xaridor ----------
/** Tasdiqlangan telefon raqami. Kirmagan bo'lsa, null. */
export async function guest(): Promise<string | null> {
  const key = await read(NAME.session)
  if (!key) return null
  const s = one<{ hash: string; phone: string; seen_at: number }>('SELECT hash, phone, seen_at FROM guest_sessions WHERE hash = ? AND expires_at > ?', sha(key), Date.now())
  if (s && Date.now() - s.seen_at > 60 * MIN) run('UPDATE guest_sessions SET seen_at = ? WHERE hash = ?', Date.now(), s.hash)
  return s?.phone ?? null
}
export const guestOrders = (phone: string) => all<Order>('SELECT * FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 50', phone)
/** Raqami tasdiqlangan Telegram chati: buyurtma holati o'sha yerga boradi. */
export const guestChat = (phone: string) => one<{ chat: string }>('SELECT chat FROM guests WHERE phone = ?', phone)?.chat ?? ''
export async function leave() {
  run('DELETE FROM guest_sessions WHERE hash = ?', sha(await read(NAME.session)))
  await drop(NAME.session)
}

// ---------- Kirish ----------
const botLink = (id: string) => (botHasToken() && settings().bot_username ? `https://t.me/${settings().bot_username}?start=${START}${id}` : '')
const step = async () => {
  const key = await read(NAME.step)
  return key ? one<Code>('SELECT * FROM guest_codes WHERE hash = ? AND expires_at > ?', sha(key), Date.now()) : undefined
}
export async function waiting() {
  const c = await step()
  return c ? { phone: c.phone, link: botLink(c.id) } : null
}
/** Kirishni boshlaydi. Qaytgan ish javobdan keyin bajariladi: raqam bizda bor-yo'qligi javobdan ham, vaqtidan ham bilinmaydi. */
export async function askCode(phone: string, lang: string): Promise<() => Promise<void>> {
  const [key, id] = [randomBytes(32).toString('base64url'), randomBytes(16).toString('base64url')]
  run('DELETE FROM guest_codes WHERE expires_at < ?', Date.now())
  run('INSERT INTO guest_codes(id, hash, phone, lang, expires_at) VALUES(?, ?, ?, ?, ?)', id, sha(key), phone, lang, Date.now() + CODE_LIFE)
  await put(NAME.step, key, CODE_LIFE)
  return async () => {
    const chat = guestChat(phone)
    if (chat && botHasToken()) await sendCode(id, chat).catch((e) => console.error('Xaridor kodi ketmadi:', cleanError(e)))
  }
}
export async function cancelCode() {
  run('DELETE FROM guest_codes WHERE hash = ?', sha(await read(NAME.step)))
  await drop(NAME.step)
}
export async function enter(text: string): Promise<'ok' | 'eskirdi' | 'xato'> {
  const c = await step()
  if (!c) return 'eskirdi'
  const code = text.replace(/\D/g, '')
  // 8 xonali kodni do'kon egasi qo'ng'iroqda aytadi, 6 xonalisi Telegramga keladi.
  const row = code.length === 8 ? one<Code>(`SELECT * FROM guest_codes WHERE hash = '' AND phone = ? AND expires_at > ? ORDER BY expires_at DESC`, c.phone, Date.now()) : c
  if (!row?.code || row.code !== sha(row.id + code)) {
    if (row) run('UPDATE guest_codes SET tries = tries + 1 WHERE id = ?', row.id)
    run('DELETE FROM guest_codes WHERE tries >= ?', TRIES)
    return (await step()) ? 'xato' : 'eskirdi'
  }
  const key = randomBytes(32).toString('base64url')
  tx(() => {
    run('DELETE FROM guest_codes WHERE id IN (?, ?)', c.id, row.id)
    run('DELETE FROM guest_sessions WHERE expires_at < ?', Date.now())
    run('INSERT INTO guest_sessions(hash, phone, seen_at, expires_at) VALUES(?, ?, ?, ?)', sha(key), c.phone, Date.now(), Date.now() + SESSION)
    // Telegram orqali tasdiqlandi: davom etayotgan buyurtmalar holati ham o'sha chatga boradi.
    if (row.chat) run(`UPDATE orders SET customer_chat = ?, told_status = status WHERE phone = ? AND customer_chat = '' AND status NOT IN ('topshirildi', 'bekor')`, row.chat, c.phone)
  })
  await put(NAME.session, key, SESSION)
  await drop(NAME.step)
  return 'ok'
}
/** Telegrami yo'q xaridor uchun: egasi shu kodni raqamning o'ziga qo'ng'iroq qilib aytadi. */
export function ownerCode(phone: string): string {
  const [id, code] = [randomBytes(16).toString('base64url'), String(randomInt(0, 100_000_000)).padStart(8, '0')]
  run(`DELETE FROM guest_codes WHERE hash = '' AND phone = ?`, phone)
  run(`INSERT INTO guest_codes(id, hash, phone, code, expires_at) VALUES(?, '', ?, ?, ?)`, id, phone, sha(id + code), Date.now() + OWNER_LIFE)
  return `${code.slice(0, 4)} ${code.slice(4)}`
}

// ---------- Bot tomoni ----------
const say = (chat: string, text: string, extra: object = {}) => call('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', ...extra })

async function sendCode(id: string, chat: string) {
  const c = one<Code>('SELECT * FROM guest_codes WHERE id = ? AND expires_at > ?', id, Date.now())
  if (!c) return
  const t = tOf(c.lang)
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  run('UPDATE guest_codes SET code = ?, chat = ? WHERE id = ?', sha(id + code), chat, id)
  await say(chat, `🔐 ${esc(settings().shop_name)}: ${t('saytga kirish kodi')} <code>${code}</code>\n\n${t('Kodni hech kimga aytmang. Siz kirmayotgan bo‘lsangiz, bu xabarga e’tibor bermang.')}`, { reply_markup: { remove_keyboard: true } })
}
/** Saytdagi "Kodni Telegramda olish" tugmasidan kelgan odam. */
export async function guestStart(chat: number, id: string) {
  const c = one<Code>('SELECT * FROM guest_codes WHERE id = ? AND expires_at > ?', id, Date.now())
  if (!c) return void (await say(String(chat), 'Havola eskirgan. Saytda raqamingizni qaytadan yozing.\nСсылка устарела. Введите номер на сайте ещё раз.'))
  if (guestChat(c.phone) === String(chat)) return sendCode(id, String(chat))
  run('UPDATE guest_codes SET chat = ? WHERE id = ?', String(chat), id)
  const t = tOf(c.lang)
  await say(String(chat), t('Raqam sizniki ekanini tasdiqlash uchun pastdagi tugmani bosing. Bu bir marta kerak bo‘ladi.'), {
    reply_markup: { keyboard: [[{ text: t('📱 Raqamimni yuborish'), request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
  })
}
/** Odam o'z raqamini yubordi. Birovning kontakti qabul qilinmaydi. */
export async function guestContact(chat: number, contact: { phone_number: string; user_id?: number }) {
  const c = one<Code>('SELECT * FROM guest_codes WHERE chat = ? AND expires_at > ? ORDER BY expires_at DESC', String(chat), Date.now())
  const t = tOf(c?.lang ?? 'uz')
  const gone = { reply_markup: { remove_keyboard: true } }
  const phone = phoneNorm(`+${contact.phone_number.replace(/\D/g, '')}`)
  if (contact.user_id !== chat || !phone) return void (await say(String(chat), t('Bu sizning raqamingiz emas. Pastdagi tugma bilan o‘z raqamingizni yuboring.')))
  if (!c) return void (await say(String(chat), t('Avval saytdagi “Buyurtmam” bo‘limida raqamingizni yozing.'), gone))
  if (c.phone !== phone) return void (await say(String(chat), t('Saytda boshqa raqam yozilgan. Saytda shu Telegram ochilgan raqamni yozing yoki do‘konga qo‘ng‘iroq qiling.'), gone))
  run('INSERT INTO guests(phone, chat, at) VALUES(?, ?, ?) ON CONFLICT(phone) DO UPDATE SET chat = excluded.chat, at = excluded.at', phone, String(chat), now())
  await sendCode(c.id, String(chat))
}
