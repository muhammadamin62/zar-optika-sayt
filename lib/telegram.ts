import { CLIENT_TEXT, cut, hello, money, NEXT_HINT, OWN_LENS, payState, phoneView, prepay, rxLines, STATUSES, type Rx, type Status } from './const.ts'
import { all, now, one, orderNo, paidSum, run, settings, type Order, type OrderItem } from './db.ts'
import { tOf } from './til-server.ts'

// Token faqat .env.local faylida turadi, bazaga ham, brauzerga ham chiqmaydi.
export const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || ''
const API = () => process.env.TELEGRAM_API || 'https://api.telegram.org'
export const botHasToken = () => !!token()
/** Mijozga xabar shuncha kutib ketadi: adashib bosilgan tugmani qaytarishga ulgurasiz. */
const TELL_DELAY = Number(process.env.TELEGRAM_DELAY_MS) || 10_000

export class TgError extends Error {
  code: number
  constructor(message: string, code: number) { super(message); this.code = code }
}

export async function call<T = unknown>(method: string, body: object | FormData, ms = 10_000, stop?: AbortSignal): Promise<T> {
  const form = body instanceof FormData
  for (let attempt = 0; ; attempt++) {
    const limit = AbortSignal.timeout(ms)
    const res = await fetch(`${API()}/bot${token()}/${method}`, {
      method: 'POST',
      headers: form ? undefined : { 'Content-Type': 'application/json' },
      body: form ? body : JSON.stringify(body),
      signal: stop ? AbortSignal.any([limit, stop]) : limit,
      cache: 'no-store',
    })
    const data = (await res.json()) as { ok: boolean; result: T; description?: string; parameters?: { retry_after?: number } }
    if (data.ok) return data.result
    const wait = data.parameters?.retry_after
    if (res.status === 429 && wait && wait <= 5 && attempt < 2) await new Promise((r) => setTimeout(r, wait * 1000))
    else throw new TgError(data.description || `Telegram xatosi ${res.status}`, res.status)
  }
}

/** Botga yuborilgan faylni yuklab oladi. */
export async function download(fileId: string): Promise<Buffer> {
  const { file_path } = await call<{ file_path: string }>('getFile', { file_id: fileId })
  const res = await fetch(`${API()}/file/bot${token()}/${file_path}`, { signal: AbortSignal.timeout(30_000), cache: 'no-store' })
  if (!res.ok) throw new TgError('Rasm Telegramdan yuklanmadi', res.status)
  return Buffer.from(await res.arrayBuffer())
}

// Xato matnida token chiqib qolmasin.
export const cleanError = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e)
  return (token() ? m.replaceAll(token(), '***') : m).slice(0, 200)
}
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** Telegram tugmasi faqat internetdagi manzilni ochadi, localhost bo'lmaydi. */
export const publicSite = () => {
  const s = process.env.SITE_URL?.trim().replace(/\/$/, '') ?? ''
  return s.startsWith('https://') ? s : ''
}

// ---------- Buyurtma kartasi: matn va tugmalar ----------
export type Btn = { text: string; callback_data?: string; url?: string; style?: 'success' | 'danger' | 'primary' }
export const ICON: Record<Status, string> = {
  yangi: '🆕', tasdiqlandi: '✅', tolov: '💰', tayyorlanmoqda: '🔧', tayyor: '👓', topshirildi: '🤝', bekor: '❌',
}

export function orderMessage(o: Order, items: OrderItem[], paid: number) {
  const no = orderNo(o.id)
  const lines = [`${ICON[o.status]} <b>${o.status === 'yangi' ? `Yangi buyurtma № ${no}` : `№ ${no}: ${STATUSES[o.status].label}`}</b>`, '']
  for (const [n, i] of items.entries()) {
    if (lines.join('\n').length > 2200) { lines.push(`Yana ${items.length - n} ta ko‘zoynak admin panelda`, ''); break }
    lines.push(`👓 <b>${esc(i.frame_name)}</b>: ${money(i.frame_price)}`)
    lines.push(i.lens_name === OWN_LENS ? '☀️ Quyosh ko‘zoynagi, o‘zining linzasi bilan' : i.lens_name ? `Linza: ${esc(i.lens_name)}, ${money(i.lens_price)}` : 'Linzasiz, faqat oprava')
    if (i.sale) lines.push(`🏷 Chegirma: ${esc(i.sale)}`)
    const rx = rxLines(JSON.parse(i.rx) as Rx).map(esc)
    lines.push(...rx)
    if (i.rx_mode === 'rasm' && !rx.length) lines.push('📄 Retsept rasmi bor, pastdagi tugma bilan ochiladi')
    if (i.rx_mode === 'bilmayman') lines.push('❗ Retseptni qo‘ng‘iroqda so‘rang')
    lines.push('')
  }
  lines.push(`Jami: <b>${money(o.total)}</b>`)
  if (o.status === 'bekor') { if (paid > 0) lines.push(`❗ Mijozga qaytarish kerak: <b>${money(paid)}</b>`) }
  else if (paid > 0) lines.push(`Olindi: ${money(paid)}`, o.total > paid ? `Qoldi: <b>${money(o.total - paid)}</b>` : 'To‘liq to‘langan')
  else lines.push(`Oldindan to‘lov: ${money(prepay(o.total))}`)
  lines.push('', `Mijoz: ${esc(o.name)}`, `Telefon: ${esc(phoneView(o.phone).replace(/\u00a0/g, ' '))}`)
  lines.push(o.delivery === 'yetkazish' ? `Yetkazish: ${esc(o.address)}` : 'O‘zi olib ketadi')
  if (o.comment) lines.push(`Mijoz izohi: ${esc(o.comment)}`)
  if (o.admin_note) lines.push(`Izohingiz: ${esc(cut(o.admin_note, 300))}`)
  if (o.lang === 'ru') lines.push('🗣 Mijoz saytni ruscha ochgan')
  if (o.customer_chat) lines.push('🔔 Mijoz holatni Telegramdan kuzatyapti')
  if (NEXT_HINT[o.status]) lines.push('', `<i>${NEXT_HINT[o.status]}</i>`)
  return lines.join('\n')
}

/** Tugma ma'lumoti: amal:buyurtma:ko'rilgan holat:ko'rilgan to'lov:summa. Eskirgan tugma shu bilan aniqlanadi. */
export function orderButtons(o: Order, items: OrderItem[], paid: number): Btn[][] {
  const left = o.total - paid
  const due = Math.min(left, Math.max(0, prepay(o.total) - paid))
  const next = (text: string, amount = 0, style?: Btn['style']): Btn => ({ text, callback_data: `n:${o.id}:${o.status}:${paid}:${amount}`, style })
  const money1 = (text: string, amount: number): Btn => ({ text, callback_data: `p:${o.id}:${o.status}:${paid}:${amount}`, style: 'success' })
  const ask = (text: string): Btn => ({ text, callback_data: `s:${o.id}:${o.status}` })
  const rows: Btn[][] = []
  if (o.status === 'yangi') rows.push([next('✅ Tasdiqlash', 0, 'success')])
  if (o.status === 'tasdiqlandi') {
    if (due > 0) {
      rows.push([next(`💰 ${money(due)} tushdi`, due, 'success')])
      const other = [ask('Boshqa summa')]
      if (left > due) other.unshift(next(`To‘liq ${money(left)}`, left))
      rows.push(other)
    } else rows.push([next('Oldindan to‘lov olingan, davom etish', 0, 'success')])
  }
  if (o.status === 'tolov') rows.push([next('🔧 Tayyorlashga berdim', 0, 'success')])
  if (o.status === 'tayyorlanmoqda') rows.push([next('👓 Ko‘zoynak tayyor', 0, 'success')])
  if ((o.status === 'tolov' || o.status === 'tayyorlanmoqda') && left > 0) rows.push([ask('💰 Yana pul keldi')])
  if (o.status === 'tayyor') {
    if (left > 0) rows.push([next(`🤝 Topshirildi, ${money(left)} olindi`, left, 'success')], [next('Topshirildi, puli keyin'), ask('Boshqa summa')])
    else rows.push([next('🤝 Topshirildi', 0, 'success')])
  }
  if (o.status === 'topshirildi' && left > 0) rows.push([money1(`💰 Qolgan ${money(left)} olindi`, left)], [ask('Boshqa summa')])
  if (o.status === 'bekor') {
    if (paid > 0) rows.push([money1(`Mijozga ${money(paid)} qaytardim`, paid)])
    rows.push([{ text: 'Qayta ochish', callback_data: `o:${o.id}:bekor` }])
  }
  const links: Btn[] = [{ text: '💬 Mijozga yozish', url: `https://t.me/${o.phone}?text=${encodeURIComponent(hello(o, orderNo(o.id), paid))}` }]
  if (items.some((i) => i.rx_file)) links.push({ text: '📄 Retsept rasmi', callback_data: `f:${o.id}` })
  rows.push(links)
  if (publicSite()) rows.push([{ text: 'Saytda ochish', url: `${publicSite()}/admin/buyurtma/${o.id}` }])
  const undo: Btn[] = []
  if (o.status !== 'yangi' && o.status !== 'bekor') undo.push({ text: '↩️ Orqaga', callback_data: `b:${o.id}:${o.status}` })
  if (o.status !== 'bekor' && o.status !== 'topshirildi') undo.push({ text: 'Bekor qilish', callback_data: `x:${o.id}:${o.status}`, style: 'danger' })
  if (undo.length) rows.push(undo)
  return rows
}

function card(orderId: number) {
  const o = one<Order>('SELECT * FROM orders WHERE id = ?', orderId)
  if (!o) return null
  const items = all<OrderItem>('SELECT * FROM order_items WHERE order_id = ? ORDER BY id', orderId)
  const paid = paidSum(o.id)
  return {
    text: orderMessage(o, items, paid), parse_mode: 'HTML', link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: orderButtons(o, items, paid) },
  }
}

export async function sendCard(orderId: number, chat: string) {
  const c = card(orderId)
  if (!c) return
  const m = await call<{ message_id: number }>('sendMessage', { chat_id: chat, ...c })
  run('INSERT OR REPLACE INTO tg_cards(chat, msg, order_id) VALUES(?, ?, ?)', chat, m.message_id, orderId)
}

/** Yangi buyurtmani egasiga yuboradi. Xato bo'lsa buyurtma saqlanib qoladi, bot keyinroq o'zi qayta yuboradi. */
export async function notifyOrder(orderId: number): Promise<string> {
  const chat = settings().tg_chat_id
  let state = 'ulanmagan'
  if (token() && chat) {
    try {
      await sendCard(orderId, chat)
      state = 'yuborildi'
    } catch (e) {
      state = `xato: ${cleanError(e)}`
    }
  }
  run('UPDATE orders SET tg_state = ? WHERE id = ?', state, orderId)
  return state
}

const g = globalThis as unknown as { __tgQueue?: Promise<unknown>; __bot?: { stop: AbortController; ok: boolean; error: string } }

/** Telegramdagi kartalarni bazadagi holatga tenglashtiradi. Navbat bilan: eski holat yangisining ustiga yozilmasin. */
export function flushCards(): Promise<void> {
  const work = async () => {
    if (!token()) return
    for (const c of all<{ chat: string; msg: number; order_id: number }>('SELECT * FROM tg_cards WHERE stale = 1 AND dead = 0 AND chat = ? ORDER BY msg DESC LIMIT 30', settings().tg_chat_id)) {
      const body = card(c.order_id)
      run('UPDATE tg_cards SET stale = 0 WHERE chat = ? AND msg = ?', c.chat, c.msg)
      if (!body) continue
      try {
        await call('editMessageText', { chat_id: c.chat, message_id: c.msg, ...body })
      } catch (e) {
        const m = cleanError(e)
        if (/not modified/i.test(m)) continue
        if (e instanceof TgError && e.code >= 400 && e.code < 500 && e.code !== 429) run('UPDATE tg_cards SET dead = 1 WHERE chat = ? AND msg = ?', c.chat, c.msg)
        else {
          run('UPDATE tg_cards SET stale = 1 WHERE chat = ? AND msg = ?', c.chat, c.msg)
          return // aloqa yo'q, bot keyingi aylanishda qayta urinadi
        }
      }
    }
  }
  const run1 = (g.__tgQueue ?? Promise.resolve()).then(work, work)
  g.__tgQueue = run1.catch(() => {})
  return run1
}

/** Buyurtma qayerda o'zgarsa ham shu chaqiriladi: karta yangilanadi, mijozga xabar navbatga turadi. */
export async function orderChanged(orderId: number) {
  run('UPDATE tg_cards SET stale = 1 WHERE order_id = ? AND dead = 0', orderId)
  setTimeout(() => void tellCustomers().catch(() => {}), TELL_DELAY + 100).unref()
  await flushCards()
}

// ---------- Mijozga xabarlar ----------
export function customerMessage(o: Order) {
  const s = settings()
  const t = tOf(o.lang)
  const left = o.total - paidSum(o.id)
  const pay = payState(o.total, o.total - left)
  const payText = t(pay.text, { n: pay.percent })
  const lines = [`<b>${esc(s.shop_name)}</b>, ${t('buyurtma № {n}', { n: orderNo(o.id) })}`, '', `${ICON[o.status]} ${t(CLIENT_TEXT[o.status])}`]
  if (o.status === 'tasdiqlandi') lines.push(`${t('Oldindan to‘lov')}: ${t.money(Math.min(left, prepay(o.total)))}`)
  if (o.status === 'tolov' || o.status === 'tayyorlanmoqda') lines.push(`${payText}: ${t.money(o.total - left)}${left > 0 ? `. ${t('Qoldi')}: ${t.money(left)}` : ''}`)
  if (o.status === 'tayyor') {
    if (left > 0) lines.push(`${t('Qolgan to‘lov')}: ${t.money(left)}`)
    if (o.delivery === 'olib') {
      if (s.address) lines.push(`${t('Manzil')}: ${esc(t.own(s.address, s.address_ru))}`)
      if (s.work_hours) lines.push(`${t('Ish vaqti')}: ${esc(t.own(s.work_hours, s.work_hours_ru))}`)
    } else lines.push(t('Yetkazish vaqtini siz bilan kelishamiz.'))
  }
  const rows: Btn[][] = []
  if (s.tg_username) rows.push([{ text: t('Do‘konga yozish'), url: `https://t.me/${s.tg_username}?text=${encodeURIComponent(t('Salom! № {n} buyurtma bo‘yicha yozyapman.', { n: orderNo(o.id) }))}` }])
  if (publicSite()) rows.push([{ text: t('Buyurtmani ochish'), url: `${publicSite()}/buyurtma/${o.token}` }])
  return { text: lines.join('\n'), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: rows } }
}

/** Holati o'zgargan, lekin mijozga hali aytilmagan buyurtmalar bo'yicha xabar yuboradi. */
export async function tellCustomers() {
  if (!token()) return
  const ready = new Date(Date.now() - TELL_DELAY).toISOString()
  for (const o of all<Order>(`SELECT * FROM orders WHERE customer_chat <> '' AND told_status <> status AND status_at <= ?`, ready)) {
    // Avval belgilab olamiz: ikki joydan bir vaqtda chaqirilsa ham xabar bitta ketadi.
    if (!run('UPDATE orders SET told_status = status WHERE id = ? AND status = ? AND told_status = ?', o.id, o.status, o.told_status).changes) continue
    if (o.status === 'yangi') continue
    try {
      await call('sendMessage', { chat_id: o.customer_chat, ...customerMessage(o) })
    } catch (e) {
      if (e instanceof TgError && e.code === 403) run(`UPDATE orders SET customer_chat = '' WHERE id = ?`, o.id) // mijoz botni to'xtatgan
      else if (!(e instanceof TgError) || e.code === 429 || e.code >= 500) run('UPDATE orders SET told_status = ? WHERE id = ? AND told_status = ?', o.told_status, o.id, o.status)
    }
  }
}

// ---------- Sozlamalar sahifasi uchun ----------
export async function sendTest(chat = settings().tg_chat_id): Promise<string> {
  try {
    await call('sendMessage', { chat_id: chat, text: '✅ Bot saytga ulandi. Yangi buyurtmalar shu yerga keladi, holatini tugmalar bilan o‘zgartirasiz. Boshlash uchun /menu ni bosing.' })
    return ''
  } catch (e) {
    return cleanError(e)
  }
}
/** Oxirgi bir kunda botga yozganlar: egasi o'zini shu yerdan tanlaydi. */
export const recentChats = () =>
  all<{ id: string; name: string }>('SELECT id, name FROM bot_chats WHERE at > ? ORDER BY at DESC LIMIT 10', new Date(Date.now() - 86400_000).toISOString())
export const seenChat = (id: string, name: string) =>
  run('INSERT INTO bot_chats(id, name, at) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, at = excluded.at', id, name, now())
export const botHealth = () => ({ ok: g.__bot?.ok ?? false, error: g.__bot?.error ?? '' })
