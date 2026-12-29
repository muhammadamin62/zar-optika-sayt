'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { cancelLogin, checkPassword, endOthers, endSession, enterCode, hashPassword, isAdmin, login as start, requireAdmin, warn, weakPassword } from '@/lib/auth.ts'
import { snapshot } from '@/lib/backup.ts'
import { finishCall } from '@/lib/calls.ts'
import { COLORS, GENDERS, has, KINDS, money, phoneNorm, SHAPES } from '@/lib/const.ts'
import { all, one, paidSum, PUBLIC_KEYS, run, setSetting, settings, tx, type OrderItem } from '@/lib/db.ts'
import { BULK, bulkFrames, changeStock, writeFrame, type BulkOp } from '@/lib/goods.ts'
import { deleteFrameImage, ImageError } from '@/lib/images.ts'
import { sendCopy } from '@/lib/jobs.ts'
import { tooOften } from '@/lib/limit.ts'
import { addPayment, advance, back, cancel, getOrder, log, reopen, Stop } from '@/lib/orders.ts'
import { readRx } from '@/lib/rx.ts'
import { fromLocal, saleIds, type Target } from '@/lib/sale-rule.ts'
import { dropSale, getSale, toggleSale, writeSale } from '@/lib/sales.ts'
import { ownerCode } from '@/lib/guest.ts'
import { dropStyle, saveStyle, styles } from '@/lib/styles.ts'
import { notifyOrder, orderChanged, sendTest } from '@/lib/telegram.ts'

export type Result = { ok?: string; error?: string }
const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max)
const int = (f: FormData, k: string) => {
  const s = str(f, k, 20).replace(/[\s\u00a0]/g, '')
  return /^\d{1,10}$/.test(s) ? Number(s) : null
}
const refresh = () => revalidatePath('/', 'layout')

async function guard(fn: () => Result | Promise<Result>): Promise<Result> {
  await requireAdmin()
  try {
    const r = await fn()
    refresh()
    return r
  } catch (e) {
    if (e instanceof Stop || e instanceof ImageError) return { error: e.message }
    throw e
  }
}

// ---------- Kirish ----------
export async function login(f: FormData): Promise<Result> {
  const r = await start(String(f.get('password') ?? ''))
  if (r.error) return { error: r.error }
  redirect(r.done ? '/admin' : '/admin/kirish?kod=1')
}
export async function sendCode(f: FormData): Promise<Result> {
  const r = await enterCode(str(f, 'code', 20))
  if (r.error) return { error: r.error }
  redirect(r.again ? '/admin/kirish?eskirdi=1' : '/admin')
}
export async function restartLogin() {
  await cancelLogin()
  redirect('/admin/kirish')
}
export async function logout() {
  if (await isAdmin()) await endSession()
  redirect('/admin/kirish')
}
export const changePassword = async (f: FormData) =>
  guard(async () => {
    const next = String(f.get('next') ?? '')
    if (tooOften('parol', 6, 10)) throw new Stop('Juda ko‘p urinish. 10 daqiqadan keyin qayta urinib ko‘ring.')
    if (!checkPassword(String(f.get('current') ?? ''))) throw new Stop('Hozirgi parol noto‘g‘ri.')
    const weak = weakPassword(next)
    if (weak) throw new Stop(weak)
    setSetting('admin_hash', hashPassword(next))
    await endOthers()
    after(() => warn('🔑 Admin panel paroli almashtirildi, boshqa qurilmalar chiqarildi. Buni siz qilmagan bo‘lsangiz, tugmani bosing va darhol yangi parol qo‘ying.', undefined, true))
    return { ok: 'Parol almashtirildi. Boshqa qurilmalarda qaytadan kiriladi.' }
  })
export const logoutOthers = async (_: FormData) =>
  guard(async () => {
    const n = await endOthers()
    return { ok: n ? `${n} ta qurilma chiqarildi.` : 'Boshqa qurilma yo‘q edi.' }
  })

// ---------- Buyurtmalar ----------
const orderId = (f: FormData) => int(f, 'id') ?? 0
/** Buyurtmani o'zgartiradi va Telegramdagi kartani ham yangilaydi. */
const onOrder = (f: FormData, fn: (id: number) => string) =>
  guard(() => {
    const id = orderId(f)
    const ok = fn(id)
    after(() => orderChanged(id))
    return { ok }
  })
const sumOf = (f: FormData) => {
  const n = str(f, 'amount') ? int(f, 'amount') : 0
  if (n === null) throw new Stop('To‘lov summasini raqam bilan yozing.')
  return n
}
export const advanceOrder = async (f: FormData) => onOrder(f, (id) => (advance(id, str(f, 'from'), sumOf(f)), 'Saqlandi.'))
export const backOrder = async (f: FormData) => onOrder(f, (id) => (back(id), 'Oldingi holatga qaytdi.'))
export const cancelOrder = async (f: FormData) => onOrder(f, (id) => (cancel(id), 'Buyurtma bekor qilindi.'))
export const reopenOrder = async (f: FormData) => onOrder(f, (id) => (reopen(id), 'Buyurtma qayta ochildi.'))
export const addMoney = async (f: FormData) => onOrder(f, (id) => (addPayment(id, sumOf(f)), 'Yozildi.'))

export const deletePayment = async (f: FormData) =>
  guard(() => tx(() => {
    const p = one<{ id: number; order_id: number; amount: number }>('SELECT * FROM payments WHERE id = ?', int(f, 'id') ?? 0)
    if (!p) throw new Stop('To‘lov topilmadi.')
    run('DELETE FROM payments WHERE id = ?', p.id)
    log(p.order_id, `${money(p.amount)} yozuvi o‘chirildi`)
    after(() => orderChanged(p.order_id))
    return { ok: 'O‘chirildi.' }
  }))

export const saveOrder = async (f: FormData) =>
  guard(() => tx(() => {
    const o = getOrder(orderId(f))
    const total = int(f, 'total')
    if (total === null) throw new Stop('Kelishilgan narxni raqam bilan yozing.')
    if (total < paidSum(o.id)) throw new Stop('Narx olingan puldan kam bo‘lolmaydi.')
    if (total !== o.total) log(o.id, `Narx o‘zgardi: ${money(o.total)} o‘rniga ${money(total)}`)
    run('UPDATE orders SET total = ?, admin_note = ? WHERE id = ?', total, str(f, 'admin_note', 2000), o.id)
    after(() => orderChanged(o.id))
    return { ok: 'Saqlandi.' }
  }))

export const saveItemRx = async (f: FormData) =>
  guard(() => {
    const it = one<OrderItem>('SELECT * FROM order_items WHERE id = ?', int(f, 'id') ?? 0)
    if (!it) throw new Stop('Tovar topilmadi.')
    const r = readRx(f, 'rx_')
    if (r.error) throw new Stop(r.error)
    if (r.empty) throw new Stop('Kamida bitta ko‘z qiymatini kiriting.')
    run(`UPDATE order_items SET rx = ?, rx_mode = CASE rx_mode WHEN 'rasm' THEN 'rasm' ELSE 'yozma' END WHERE id = ?`, JSON.stringify(r.rx), it.id)
    log(it.order_id, `Retsept yozildi: ${it.frame_name}`)
    after(() => orderChanged(it.order_id))
    return { ok: 'Retsept saqlandi.' }
  })

export const resendTelegram = async (f: FormData) =>
  guard(async () => {
    const s = await notifyOrder(getOrder(orderId(f)).id)
    return s === 'yuborildi' ? { ok: 'Telegramga yuborildi.' } : { error: s === 'ulanmagan' ? 'Bot hali ulanmagan. Sozlamalar bo‘limiga qarang.' : s }
  })

/** Telegrami yo'q xaridorga: "Buyurtmam" sahifasiga kirish kodi. */
export const giveCode = async (f: FormData) => {
  await requireAdmin()
  const o = getOrder(orderId(f))
  const code = ownerCode(o.phone)
  log(o.id, 'Mijozga saytga kirish kodi berildi')
  return { ok: `Kod: ${code}. Uni faqat shu raqamga qo‘ng‘iroq qilib ayting, 30 daqiqa ishlaydi.` }
}

export const closeCall = async (f: FormData) =>
  guard(async () => {
    await finishCall(int(f, 'id') ?? 0)
    return { ok: 'Belgilandi.' }
  })

// ---------- Opravalar ----------
export async function saveFrame(f: FormData): Promise<Result> {
  let created = 0
  const r = await guard(async () => {
    const id = int(f, 'id')
    const [name, price, stock, old] = [str(f, 'name', 80), int(f, 'price'), int(f, 'stock'), str(f, 'old_price') ? int(f, 'old_price') : 0]
    const shape = f.get('shape'), color = f.get('color'), gender = f.get('gender'), kind = f.get('kind'), style = f.get('style')
    if (!name) throw new Stop('Oprava nomini yozing.')
    if (!price) throw new Stop('Narxni raqam bilan yozing.')
    if (old === null) throw new Stop('Eski narxni raqam bilan yozing.')
    if (stock === null) throw new Stop('Nechta borligini yozing, yo‘q bo‘lsa 0.')
    if (!has(SHAPES, shape) || !has(COLORS, color) || !has(GENDERS, gender) || !has(KINDS, kind)) throw new Stop('Shakl, rang, bo‘lim va kim uchunligini tanlang.')
    const size = (k: string, label: string, min: number, max: number) => {
      if (!str(f, k)) return null
      const v = int(f, k)
      if (v === null || v < min || v > max) throw new Stop(`${label} ${min} dan ${max} mm gacha bo‘ladi.`)
      return v
    }
    const photos = f.getAll('photos').filter((p): p is File => p instanceof File && p.size > 0)
    if (photos.length > 8) throw new Stop('Bir martada 8 tagacha rasm yuklang.')
    const saved = await writeFrame(id, {
      name, price, old_price: old, stock, shape, color, gender, kind, style: has(styles(), style) ? style : '', name_ru: str(f, 'name_ru', 80), description_ru: str(f, 'description_ru', 2000), brand: str(f, 'brand', 60), code: str(f, 'code', 40), material: str(f, 'material', 60),
      description: str(f, 'description', 2000), active: f.get('active') ? 1 : 0,
      lens_width: size('lens_width', 'Linza eni', 30, 75), bridge: size('bridge', 'Ko‘prik', 8, 35), temple: size('temple', 'Oyoqcha', 80, 170),
    }, photos)
    if (!id) created = saved
    return { ok: 'Saqlandi.' }
  })
  if (created && !r.error) redirect(`/admin/opravalar/${created}?yangi=1`)
  return r
}
export const bulkSave = async (f: FormData) =>
  guard(() => {
    const op = f.get('op')
    if (!has(BULK, op) || op === 'chegirma') throw new Stop('Nima qilishni tanlang.')
    return { ok: bulkFrames(saleIds(str(f, 'ids', 5000)), op as BulkOp, str(f, 'value', 30)) }
  })
export const stepStock = async (f: FormData) => guard(() => ({ ok: changeStock(int(f, 'id') ?? 0, f.get('by') === '-1' ? -1 : 1) }))

export const mainImage = async (f: FormData) =>
  guard(() => {
    const i = one<{ id: number; frame_id: number }>('SELECT id, frame_id FROM frame_images WHERE id = ?', int(f, 'id') ?? 0)
    if (!i) throw new Stop('Rasm topilmadi.')
    run('UPDATE frame_images SET sort = (SELECT MIN(sort) - 1 FROM frame_images WHERE frame_id = ?) WHERE id = ?', i.frame_id, i.id)
    return { ok: 'Asosiy rasm qilindi.' }
  })
export const removeImage = async (f: FormData) =>
  guard(async () => {
    const i = one<{ id: number; file: string }>('SELECT id, file FROM frame_images WHERE id = ?', int(f, 'id') ?? 0)
    if (!i) throw new Stop('Rasm topilmadi.')
    run('DELETE FROM frame_images WHERE id = ?', i.id)
    await deleteFrameImage(i.file)
    return { ok: 'Rasm o‘chirildi.' }
  })

async function dropFrames(where: string, ...args: number[]) {
  snapshot() // o'chirishdan oldin nusxa: adashib o'chirilsa ham qaytarib bo'ladi
  const files = all<{ file: string }>(`SELECT file FROM frame_images WHERE frame_id IN (SELECT id FROM frames WHERE ${where})`, ...args)
  const n = Number(run(`DELETE FROM frames WHERE ${where}`, ...args).changes)
  await Promise.all(files.map((x) => deleteFrameImage(x.file)))
  return n
}
export async function deleteFrame(f: FormData): Promise<Result> {
  const r = await guard(async () => {
    if (!(await dropFrames('id = ?', int(f, 'id') ?? 0))) throw new Stop('Oprava topilmadi.')
    return {}
  })
  if (r.error) return r
  redirect('/admin/opravalar')
}
export const deleteSamples = async (_: FormData) =>
  guard(async () => {
    const n = await dropFrames('sample = 1')
    const l = Number(run('DELETE FROM lenses WHERE sample = 1').changes)
    return { ok: `${n} ta namuna oprava va ${l} ta namuna linza o‘chirildi.` }
  })

// ---------- Uslublar ----------
export const writeStyle = async (f: FormData) =>
  guard(() => ({ ok: saveStyle(str(f, 'key', 50), { label: str(f, 'label', 24), label_ru: str(f, 'label_ru', 24), hint: str(f, 'hint', 60), hint_ru: str(f, 'hint_ru', 60) }) }))
export const removeStyle = async (f: FormData) => guard(() => ({ ok: dropStyle(str(f, 'key', 50)) }))

// ---------- Chegirmalar ----------
export async function saveSale(f: FormData): Promise<Result> {
  let id = 0
  const r = await guard(() => {
    const old = int(f, 'id')
    const [starts, ends] = [str(f, 'starts', 20), str(f, 'ends', 20)]
    if ((starts && !fromLocal(starts)) || (ends && !fromLocal(ends))) throw new Stop('Sana va vaqtni to‘liq tanlang.')
    id = writeSale(old, {
      name: str(f, 'name', 60), name_ru: str(f, 'name_ru', 60), kind: f.get('kind') === 'sum' ? 'sum' : 'foiz', value: int(f, 'value') ?? 0,
      target: str(f, 'target', 20) as Target, target_value: str(f, 'target_value', 5000),
      starts_at: fromLocal(starts), ends_at: fromLocal(ends), active: old ? getSale(old).active : 1, banner: f.get('banner') ? 1 : 0,
    })
    return { ok: 'Saqlandi.' }
  })
  if (id && !r.error) redirect('/admin/chegirmalar')
  return r
}
export const switchSale = async (f: FormData) => guard(() => ({ ok: toggleSale(int(f, 'id') ?? 0) }))
export const deleteSale = async (f: FormData) => guard(() => (dropSale(int(f, 'id') ?? 0), { ok: 'O‘chirildi.' }))

// ---------- Linzalar ----------
export const saveLens = async (f: FormData) =>
  guard(() => {
    const id = int(f, 'id')
    const name = str(f, 'name', 80)
    const price = int(f, 'price')
    if (!name) throw new Stop('Linza nomini yozing.')
    if (price === null) throw new Stop('Narxni raqam bilan yozing.')
    const v = [name, str(f, 'description', 300), str(f, 'name_ru', 80), str(f, 'description_ru', 300), price, f.get('needs_rx') ? 1 : 0, f.get('active') ? 1 : 0]
    if (id) run('UPDATE lenses SET name=?, description=?, name_ru=?, description_ru=?, price=?, needs_rx=?, active=?, sample=0 WHERE id=?', ...v, id)
    else run('INSERT INTO lenses(name, description, name_ru, description_ru, price, needs_rx, active, sort) VALUES(?,?,?,?,?,?,?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM lenses))', ...v)
    return { ok: id ? 'Saqlandi.' : 'Linza qo‘shildi.' }
  })
export const deleteLens = async (f: FormData) =>
  guard(() => {
    run('DELETE FROM lenses WHERE id = ?', int(f, 'id') ?? 0)
    return { ok: 'Linza o‘chirildi.' }
  })

// ---------- Sozlamalar ----------
export const saveSettings = async (f: FormData) =>
  guard(() => {
    const v = Object.fromEntries(PUBLIC_KEYS.map((k) => [k, str(f, k, 5000).replace(/\r\n/g, '\n')])) as Record<(typeof PUBLIC_KEYS)[number], string>
    if (!v.shop_name) throw new Stop('Do‘kon nomini yozing.')
    if (v.phone) {
      const p = phoneNorm(v.phone)
      if (!p) throw new Stop('Telefon raqam to‘liq emas.')
      v.phone = p
    }
    v.tg_username = v.tg_username.replace(/^(https?:\/\/)?(t\.me\/|telegram\.me\/)/i, '').replace(/^@/, '').replace(/[/?].*$/, '')
    if (v.tg_username && !/^[a-z][a-z0-9_]{3,31}$/i.test(v.tg_username)) throw new Stop('Telegram username noto‘g‘ri. Masalan: @dokon_nomi')
    tx(() => PUBLIC_KEYS.forEach((k) => setSetting(k, v[k])))
    return { ok: 'Saqlandi.' }
  })
export const connectChat = async (f: FormData) =>
  guard(async () => {
    const [id, name] = [str(f, 'chat_id', 30), str(f, 'chat_name', 120)]
    if (!/^-?\d+$/.test(id)) throw new Stop('Chatni tanlang.')
    const err = await sendTest(id)
    if (err) throw new Stop(`Ulanmadi, sinov xabari ketmadi: ${err}`)
    const old = settings().tg_chat_id
    setSetting('tg_chat_id', id)
    if (old && old !== id) after(() => warn('⚠️ Buyurtmalar endi boshqa Telegram chatga boradi. Buni siz qilmagan bo‘lsangiz, admin panel parolini almashtiring.', old))
    setSetting('tg_chat_name', name)
    return { ok: 'Ulandi. Telegramga sinov xabari yuborildi.' }
  })
export const testBot = async (_: FormData) =>
  guard(async () => {
    const err = await sendTest()
    return err ? { error: err } : { ok: 'Sinov xabari yuborildi.' }
  })
export const saveDaily = async (f: FormData) =>
  guard(() => {
    setSetting('tg_daily', f.get('daily') ? '1' : '0')
    return { ok: 'Saqlandi.' }
  })

// ---------- Zaxira nusxa ----------
export const backupNow = async (_: FormData) =>
  guard(() => {
    snapshot()
    return { ok: 'Nusxa olindi va tekshirildi.' }
  })
export const saveBackup = async (f: FormData) =>
  guard(async () => {
    const on = !!f.get('cloud')
    const chat = settings().tg_chat_id
    if (on && !chat) throw new Stop('Avval Telegram botni ulang.')
    if (on) await sendCopy(chat).catch(() => { throw new Stop('Nusxa Telegramga ketmadi. Internetni tekshirib, qayta urinib ko‘ring.') })
    setSetting('tg_backup', on ? '1' : '0')
    return { ok: on ? 'Yoqildi. Birinchi nusxa Telegramga yuborildi, keyin har kuni soat 20:00 dan keyin boradi.' : 'O‘chirildi.' }
  })
