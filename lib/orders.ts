// Buyurtma ustidagi amallar. Admin panel ham, Telegram tugmalari ham shu qoidalar bilan ishlaydi.
import { FLOW, money, STATUSES, type Status } from './const.ts'
import { all, now, one, orderNo, paidSum, run, tx, type Order } from './db.ts'

/** Foydalanuvchiga ko'rsatiladigan xato. */
export class Stop extends Error {}

export function getOrder(id: number): Order {
  const o = one<Order>('SELECT * FROM orders WHERE id = ?', id)
  if (!o) throw new Stop('Buyurtma topilmadi.')
  return o
}
export const log = (id: number, text: string) =>
  run('INSERT INTO order_events(order_id, text, created_at) VALUES(?, ?, ?)', id, text, now())

const setStatus = (id: number, s: Status, note: string) => {
  run('UPDATE orders SET status = ?, status_at = ? WHERE id = ?', s, now(), id)
  log(id, `Holat: ${STATUSES[s].label}${note}`)
}
const addMoney = (id: number, amount: number, step = '') =>
  run('INSERT INTO payments(order_id, amount, step, created_at) VALUES(?, ?, ?, ?)', id, amount, step, now())

/** Tugma bosilguncha holat boshqa joyda o'zgargan bo'lsa, amal ikkinchi marta bajarilmaydi. */
const same = (o: Order, from: string | null) => {
  if (from !== null && from !== o.status) throw new Stop(`Holat allaqachon o‘zgargan, hozir: ${STATUSES[o.status].label}.`)
}

/** Oprava qoldig'i tasdiqlashda kamayadi, bekor qilinsa qaytadi. */
function holdStock(o: Order) {
  if (o.stock_held) return
  const rows = all<{ frame_id: number; frame_name: string; n: number }>(
    'SELECT frame_id, frame_name, COUNT(*) AS n FROM order_items WHERE order_id = ? AND frame_id IS NOT NULL GROUP BY frame_id', o.id)
  for (const r of rows)
    if (!run('UPDATE frames SET stock = stock - ? WHERE id = ? AND stock >= ?', r.n, r.frame_id, r.n).changes)
      throw new Stop(`“${r.frame_name}” omborda yetarli emas. Avval opravaning qoldig‘ini to‘g‘rilang.`)
  run('UPDATE orders SET stock_held = 1 WHERE id = ?', o.id)
}
function freeStock(o: Order) {
  if (!o.stock_held) return
  for (const r of all<{ frame_id: number; n: number }>('SELECT frame_id, COUNT(*) AS n FROM order_items WHERE order_id = ? AND frame_id IS NOT NULL GROUP BY frame_id', o.id))
    run('UPDATE frames SET stock = stock + ? WHERE id = ?', r.n, r.frame_id)
  run('UPDATE orders SET stock_held = 0 WHERE id = ?', o.id)
}

/** Keyingi holatga o'tkazadi. amount: shu paytda olingan pul. */
export const advance = (id: number, from: string, amount: number, by = '') => tx(() => {
  const o = getOrder(id)
  same(o, from)
  const next = STATUSES[o.status].next
  if (!next) throw new Stop('Bu buyurtma yakunlangan.')
  let note = ''
  if (next === 'tasdiqlandi') {
    holdStock(o)
    run('UPDATE orders SET confirmed_at = ? WHERE id = ?', now(), o.id)
  }
  if (next === 'tolov' || next === 'topshirildi') {
    const paid = paidSum(o.id)
    const left = o.total - paid
    if (amount > left) throw new Stop(`Qolgan summa ${money(left)}, undan ko‘p yozilgan.`)
    if (next === 'tolov' && left > 0 && paid === 0 && amount === 0) throw new Stop('Tushgan summani yozing.')
    if (amount > 0) {
      addMoney(o.id, amount, next)
      note = `, ${money(amount)} olindi`
    }
  }
  setStatus(o.id, next, note + by)
  return `№ ${orderNo(o.id)}: ${STATUSES[next].label}${note}.`
})

/** Orqaga qaytarilsa, shu qadamda yozilgan pul ham o'chadi: aks holda u ikki marta yoziladi. */
export const undoSum = (o: Order) =>
  one<{ s: number }>('SELECT COALESCE(SUM(amount), 0) AS s FROM payments WHERE order_id = ? AND step = ?', o.id, o.status)!.s

export const back = (id: number, from: string | null = null, by = '') => tx(() => {
  const o = getOrder(id)
  same(o, from)
  const i = FLOW.indexOf(o.status)
  if (i < 1) throw new Stop('Orqaga qaytarib bo‘lmaydi.')
  const undo = undoSum(o)
  run('DELETE FROM payments WHERE order_id = ? AND step = ?', o.id, o.status)
  if (FLOW[i - 1] === 'yangi') {
    freeStock(o)
    run('UPDATE orders SET confirmed_at = NULL WHERE id = ?', o.id)
  }
  setStatus(o.id, FLOW[i - 1], ` (orqaga qaytarildi${undo ? `, ${money(undo)} yozuvi o‘chirildi` : ''})${by}`)
  return `№ ${orderNo(o.id)} orqaga qaytdi: ${STATUSES[FLOW[i - 1]].label}.`
})

export const cancel = (id: number, from: string | null = null, by = '') => tx(() => {
  const o = getOrder(id)
  same(o, from)
  if (o.status === 'bekor' || o.status === 'topshirildi') throw new Stop('Bu buyurtmani bekor qilib bo‘lmaydi.')
  freeStock(o)
  setStatus(o.id, 'bekor', by)
  return `№ ${orderNo(o.id)} bekor qilindi.`
})

export const reopen = (id: number, by = '') => tx(() => {
  const o = getOrder(id)
  if (o.status !== 'bekor') throw new Stop('Buyurtma bekor qilinmagan.')
  run('UPDATE orders SET confirmed_at = NULL WHERE id = ?', o.id)
  setStatus(o.id, 'yangi', ` (qayta ochildi)${by}`)
  return `№ ${orderNo(o.id)} qayta ochildi.`
})

/** Holatni o'zgartirmay pul yozadi. Bekor qilingan buyurtmada bu mijozga qaytarilgan pul. */
export const addPayment = (id: number, amount: number, seenPaid: number | null = null, by = '') => tx(() => {
  const o = getOrder(id)
  const paid = paidSum(o.id)
  if (seenPaid !== null && seenPaid !== paid) throw new Stop('Bu to‘lov allaqachon yozilgan.')
  if (!(amount > 0)) throw new Stop('Summani raqam bilan yozing.')
  if (o.status === 'bekor') {
    if (amount > paid) throw new Stop(`Mijoz ${money(paid)} to‘lagan, undan ko‘p qaytarib bo‘lmaydi.`)
    addMoney(o.id, -amount)
    log(o.id, `Mijozga ${money(amount)} qaytarildi${by}`)
    return `№ ${orderNo(o.id)}: mijozga ${money(amount)} qaytarildi.`
  }
  if (amount > o.total - paid) throw new Stop(`Qolgan summa ${money(o.total - paid)}.`)
  addMoney(o.id, amount)
  log(o.id, `${money(amount)} olindi${by}`)
  return `№ ${orderNo(o.id)}: ${money(amount)} yozildi.`
})

/** Ism, telefon yoki buyurtma raqami bo'yicha qidirish sharti. */
export function searchWhere(q: string): { sql: string; args: (string | number)[] } {
  const digits = q.replace(/\D/g, '')
  const args: (string | number)[] = [`%${q.replace(/[\\%_]/g, '\\$&')}%`]
  if (digits) args.push(`%${digits}%`, Number(digits.slice(0, 12)))
  return { sql: `(o.name LIKE ? ESCAPE '\\'${digits ? ' OR o.phone LIKE ? OR o.id + 1000 = ?' : ''})`, args }
}
