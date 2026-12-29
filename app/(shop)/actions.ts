'use server'
import { randomBytes } from 'node:crypto'
import { after } from 'next/server'
import { addCall, sendCall } from '@/lib/calls.ts'
import { has, OWN_LENS, payState, phoneNorm, RX_MODES, STATUSES, type Rx, type RxMode } from '@/lib/const.ts'
import { all, now, one, paidSum, run, tx, type Frame, type Lens, type Order } from '@/lib/db.ts'
import { askCode, cancelCode, enter, guest, guestChat, leave } from '@/lib/guest.ts'
import { deleteRxImage, ImageError, saveRxImage } from '@/lib/images.ts'
import { tooMany, tooOften } from '@/lib/limit.ts'
import { readRx } from '@/lib/rx.ts'
import { priceFrame, priceLenses, type Priced } from '@/lib/sales.ts'
import { getT } from '@/lib/til-server.ts'
import { notifyOrder } from '@/lib/telegram.ts'

export type OrderResult = { ok: true; token: string } | { ok: false; error: string; field?: string }
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max)

export async function createOrder(form: FormData): Promise<OrderResult> {
  const t = await getT()
  const fail = (error: string, field?: string, vars?: Record<string, string | number>): OrderResult => ({ ok: false, error: t(error, vars), field })
  // Odam ko'rmaydigan maydon: uni faqat spam-botlar to'ldiradi.
  if (form.get('website')) return fail('Buyurtma qabul qilinmadi.')

  const requestId = text(form, 'request_id', 60)
  if (!requestId) return fail('Sahifani yangilab, qayta urinib ko‘ring.')
  const same = one<{ token: string }>('SELECT token FROM orders WHERE request_id = ?', requestId)
  if (same) return { ok: true, token: same.token }

  const name = text(form, 'name', 80)
  if (name.length < 2) return fail('Ismingizni yozing.', 'name')
  const phone = phoneNorm(text(form, 'phone', 30))
  if (!phone) return fail('Telefon raqamni to‘liq yozing, masalan 90 123 45 67.', 'phone')
  const delivery = form.get('delivery') === 'yetkazish' ? 'yetkazish' : 'olib'
  const address = delivery === 'yetkazish' ? text(form, 'address', 300) : ''
  if (delivery === 'yetkazish' && address.length < 5) return fail('Yetkazish manzilini yozing.', 'address')

  let picked: { frameId: number; lensId: number | null }[]
  try {
    picked = JSON.parse(String(form.get('items')))
    if (!Array.isArray(picked) || !picked.length || picked.length > 10) throw 0
  } catch {
    return fail('Savat bo‘sh.')
  }

  type Line = { frame: Priced<Frame>; lens: Priced<Lens> | null; mode: RxMode | ''; rx: Rx; photo: File | null }
  const lines: Line[] = []
  const need = new Map<number, number>()
  for (const [i, p] of picked.entries()) {
    const row = one<Frame>('SELECT * FROM frames WHERE id = ? AND active = 1', Number(p?.frameId) || 0)
    if (!row) return fail('Savatdagi oprava sotuvdan olingan. Uni savatdan olib tashlang.')
    const frame = priceFrame(row) // chegirma shu paytda ishlayotgan bo'lsa, narx o'sha bilan
    const n = (need.get(frame.id) ?? 0) + 1
    need.set(frame.id, n)
    if (frame.stock < n) return fail(frame.stock ? '“{nom}” opravasidan faqat {n} ta qolgan.' : '“{nom}” opravasi tugagan.', undefined, { nom: t.title(frame.name), n: frame.stock })
    const picked = p.lensId === null ? null : one<Lens>('SELECT * FROM lenses WHERE id = ? AND active = 1', Number(p.lensId) || 0)
    if (picked === undefined) return fail('Tanlangan linza endi yo‘q. Boshqasini tanlang.')
    const lens = picked && priceLenses([picked])[0]
    const line: Line = { frame, lens, mode: '', rx: {}, photo: null }
    if (lens?.needs_rx) {
      const mode = form.get(`rx${i}_mode`)
      if (!has(RX_MODES, mode)) return fail('Retseptni qanday berishingizni tanlang.', `rx${i}_mode`)
      line.mode = mode
      if (mode === 'yozma') {
        const r = readRx(form, `rx${i}_`)
        if (r.error) return fail(r.error, r.field)
        if (r.empty) return fail('Retseptni to‘ldiring yoki “Bilmayman” ni tanlang.', `rx${i}_mode`)
        line.rx = r.rx
      }
      if (mode === 'rasm') {
        const file = form.get(`rx${i}_photo`)
        if (!(file instanceof File) || !file.size) return fail('Retsept rasmini yuklang.', `rx${i}_photo`)
        line.photo = file
      }
    }
    lines.push(line)
  }
  const total = lines.reduce((s, l) => s + l.frame.price + (l.lens?.price ?? 0), 0)
  if (total !== Number(form.get('total'))) return fail('Narx o‘zgargan. Sahifani yangilab, yangi narxni tekshiring.')
  if ((await tooMany('order', 8, 30)) || tooOften('order', 60, 60)) return fail('Bu manzildan juda ko‘p buyurtma keldi. Birozdan keyin urinib ko‘ring.')

  const files: string[] = []
  // Raqami tasdiqlangan xaridorga holat o'zgarishi Telegramga o'zi boradi.
  const chat = (await guest()) === phone ? guestChat(phone) : ''
  const token = randomBytes(18).toString('base64url')
  try {
    for (const l of lines) files.push(l.photo ? await saveRxImage(l.photo) : '')
    const id = tx(() => {
      const at = now()
      const r = run(
        `INSERT INTO orders(token, request_id, name, phone, delivery, address, comment, total, lang, created_at) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        token, requestId, name, phone, delivery, address, text(form, 'comment', 500), total, t.lang, at,
      )
      const orderId = Number(r.lastInsertRowid)
      if (chat) run('UPDATE orders SET customer_chat = ?, told_status = status WHERE id = ?', chat, orderId)
      lines.forEach((l, i) =>
        run(
          `INSERT INTO order_items(order_id, frame_id, frame_name, frame_price, lens_name, lens_price, rx_mode, rx, rx_file, sale) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          orderId, l.frame.id, [l.frame.brand, l.frame.name].filter(Boolean).join(' '), l.frame.price,
          l.lens?.name ?? (l.frame.kind === 'quyosh' ? OWN_LENS : ''), l.lens?.price ?? 0, l.mode, JSON.stringify(l.rx), files[i],
          [...new Set([l.frame.sale?.name, l.lens?.sale?.name].filter(Boolean))].join(', '),
        ),
      )
      run('INSERT INTO order_events(order_id, text, created_at) VALUES(?, ?, ?)', orderId, t.lang === 'ru' ? 'Buyurtma keldi (sayt ruscha ochilgan)' : 'Buyurtma keldi', at)
      return orderId
    })
    after(() => notifyOrder(id))
    return { ok: true, token }
  } catch (e) {
    await Promise.all(files.filter(Boolean).map(deleteRxImage))
    if (e instanceof ImageError) return fail(/juda katta/.test(e.message) ? 'Rasm juda katta, 15 MB dan oshmasin.' : /ochilmadi/.test(e.message) && t.lang === 'ru' ? 'Rasm ochilmadi. JPG, PNG yoki WEBP rasm yuklang.' : e.message)
    const dup = all<{ token: string }>('SELECT token FROM orders WHERE request_id = ?', requestId)[0]
    if (dup) return { ok: true, token: dup.token }
    console.error('Buyurtma saqlanmadi:', e)
    return fail('Buyurtma saqlanmadi. Birozdan keyin qayta urinib ko‘ring yoki qo‘ng‘iroq qiling.')
  }
}

export type FormResult = { ok?: string; error?: string; field?: string }

/** "Menga qo'ng'iroq qiling": raqam qoldirilsa, egasining botiga boradi. */
export async function requestCall(form: FormData): Promise<FormResult> {
  const t = await getT()
  if (form.get('website')) return { error: t('So‘rov qabul qilinmadi.') }
  const name = text(form, 'name', 80)
  if (name.length < 2) return { error: t('Ismingizni yozing.'), field: 'name' }
  const phone = phoneNorm(text(form, 'phone', 30))
  if (!phone) return { error: t('Telefon raqamni to‘liq yozing, masalan 90 123 45 67.'), field: 'phone' }
  if ((await tooMany('call', 5, 30)) || tooOften(`call:${phone}`, 5, 60) || tooOften('call', 60, 60)) return { error: t('So‘rovingiz bizda bor. Tez orada qo‘ng‘iroq qilamiz.') }
  const id = addCall(name, phone, text(form, 'topic', 120))
  after(() => sendCall(id).catch(() => {})) // ketmasa, bot keyinroq o'zi qayta yuboradi
  return { ok: t('Raqamingiz bizda. Tez orada qo‘ng‘iroq qilamiz.') }
}

/** Havolasini yo'qotgan xaridor buyurtmasini raqami va telefoni bilan topadi. */
export async function findOrder(form: FormData): Promise<FormResult & { token?: string }> {
  const t = await getT()
  const no = Number(text(form, 'no', 12).replace(/\D/g, ''))
  if (!no) return { error: t('Buyurtma raqamini yozing, masalan 1001.'), field: 'no' }
  const phone = phoneNorm(text(form, 'phone', 30))
  if (!phone) return { error: t('Buyurtmada yozgan telefon raqamingizni to‘liq yozing.'), field: 'phone' }
  // Raqamlarni birma-bir terib ko'rishning oldi olinadi: telefon bo'yicha ham, buyurtma bo'yicha ham.
  if ((await tooMany('find', 15, 10)) || tooOften(`find:${phone}`, 6, 10) || tooOften(`find:${no}`, 6, 10)) return { error: t('Juda ko‘p urinish. 10 daqiqadan keyin qayta urinib ko‘ring.') }
  const o = one<{ token: string }>('SELECT token FROM orders WHERE id = ? AND phone = ?', no - 1000, phone)
  return o ? { ok: t('Topildi'), token: o.token } : { error: t('Bunday buyurtma topilmadi. Raqam va telefonni tekshiring.') }
}

/** Raqam bilan kirish. Javob hamma uchun bir xil: raqam bizda bor-yo'qligi aytilmaydi. */
export async function guestPhone(form: FormData): Promise<FormResult> {
  const t = await getT()
  const phone = phoneNorm(text(form, 'phone', 30))
  if (!phone) return { error: t('Telefon raqamni to‘liq yozing, masalan 90 123 45 67.'), field: 'phone' }
  if ((await tooMany('kirish', 10, 10)) || tooOften(`kirish:${phone}`, 5, 30) || tooOften('kirish', 200, 60)) return { error: t('Juda ko‘p urinish. Birozdan keyin qayta urinib ko‘ring.') }
  after(await askCode(phone, t.lang))
  return {}
}
export async function guestCode(form: FormData): Promise<FormResult> {
  const t = await getT()
  if (await tooMany('kod', 20, 10)) return { error: t('Juda ko‘p urinish. Birozdan keyin qayta urinib ko‘ring.') }
  const r = await enter(text(form, 'code', 12))
  if (r === 'ok') return {}
  return { error: t(r === 'xato' ? 'Kod noto‘g‘ri. Oxirgi kelgan kodni yozing.' : 'Kod eskirdi. Raqamingizni qaytadan yozing.'), field: r }
}
export async function guestRestart() { await cancelCode() }
export async function guestLeave() { await leave() }

export type OrderState = { token: string; status: string; pay: string; payKey: string; ready: boolean }
/** "Buyurtmam" ro'yxati uchun: shu telefonda saqlangan maxfiy kalitlar bo'yicha holat va to'lov. */
export async function orderStates(tokens: string[]): Promise<OrderState[]> {
  if (!Array.isArray(tokens) || (await tooMany('holat', 120, 10))) return []
  const t = await getT()
  return tokens.slice(0, 20).flatMap((key) => {
    const o = typeof key === 'string' && /^[\w-]{16,64}$/.test(key) ? one<Order>('SELECT * FROM orders WHERE token = ?', key) : undefined
    if (!o) return []
    const p = payState(o.total, paidSum(o.id))
    return [{ token: o.token, status: t(STATUSES[o.status].label), pay: o.status === 'bekor' ? '' : t(p.text, { n: p.percent }), payKey: p.key, ready: o.status === 'tayyor' }]
  })
}
