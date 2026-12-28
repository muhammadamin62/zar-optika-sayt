// Buyurtma kartasidagi tugmalar: holat, to'lov, bekor qilish va retsept rasmi.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { cut, money, readSum, STATUSES } from '../const.ts'
import { all, orderNo, paidSum, run, RX_DIR, type Order } from '../db.ts'
import { addPayment, advance, back, cancel, getOrder, reopen, Stop, undoSum } from '../orders.ts'
import { call, esc, orderChanged, sendCard } from '../telegram.ts'
import { ask, attempt, closeAsk, editButtons, say, type Ask, type Msg, type Tap } from './core.ts'
import { MENU } from './menu.ts'

const askSum = (chat: number, o: Order) =>
  ask(chat, `№ ${orderNo(o.id)}: qancha pul tushdi? Qolgan summa ${money(o.total - paidSum(o.id))}.\nShu xabarga javob qilib raqam yozing, masalan 300000.`, 'Masalan 300000',
    { kind: 'sum', id: o.id, status: o.status, paid: paidSum(o.id) })

export async function answerSum(chat: number, raw: string, by: string, a: Extract<Ask, { kind: 'sum' }>) {
  const amount = readSum(raw)
  let text = `“${esc(cut(raw, 40))}” tushunarsiz. Summani to‘liq yozing, masalan 300000, va o‘sha xabarga javob qiling.`
  if (amount && amount >= 1000) {
    const r = await attempt(() => {
      const o = getOrder(a.id)
      if (o.status !== a.status || paidSum(o.id) !== a.paid) throw new Stop('Buyurtma shu orada o‘zgargan. Tugmani qaytadan bosing.')
      return o.status === 'tasdiqlandi' || o.status === 'tayyor' ? advance(o.id, o.status, amount, by) : addPayment(o.id, amount, a.paid, by)
    })
    if (r.ok) closeAsk()
    text = `${r.ok ? '✅' : '❗'} ${esc(r.text)}`
  }
  await say(chat, text, { reply_markup: MENU })
  await orderChanged(a.id)
}

async function sendRx(m: Msg, id: number) {
  const files = all<{ rx_file: string }>(`SELECT rx_file FROM order_items WHERE order_id = ? AND rx_file <> '' ORDER BY id`, id)
  for (const f of files) {
    const jpg = await sharp(await readFile(path.join(RX_DIR, `${path.basename(f.rx_file)}.webp`))).jpeg({ quality: 90 }).toBuffer()
    const form = new FormData()
    form.set('chat_id', String(m.chat.id))
    form.set('caption', `№ ${orderNo(id)}: retsept`)
    form.set('reply_parameters', JSON.stringify({ message_id: m.message_id, allow_sending_without_reply: true }))
    form.set('photo', new Blob([new Uint8Array(jpg)], { type: 'image/jpeg' }), 'retsept.jpg')
    await call('sendPhoto', form, 30_000)
  }
}

/** Tugma ma'lumoti: amal:buyurtma:ko'rilgan holat:ko'rilgan to'lov:summa. */
export async function pressOrder({ msg, by, answer }: Tap, data: string[]) {
  const [op, rawId, from = '', rawPaid, rawAmount] = data
  const id = Number(rawId)
  const chat = msg.chat.id
  const yesNo = (yes: string, act: string) => editButtons(msg, [[{ text: yes, callback_data: `${act}:${id}:${from}`, style: 'danger' }], [{ text: 'Yo‘q', callback_data: `k:${id}` }]])
  try {
    const o = getOrder(id)
    if (op === 'v') { await answer(); return void (await sendCard(id, String(chat))) }
    // Tugma bosilgan karta ro'yxatda bo'lsin: holat o'zgarsa, aynan shu xabar yangilanadi.
    run('INSERT OR IGNORE INTO tg_cards(chat, msg, order_id) VALUES(?, ?, ?)', String(chat), msg.message_id, id)
    const fresh = () => { if (o.status !== from) throw new Stop(`Holat allaqachon o‘zgargan, hozir: ${STATUSES[o.status].label}.`) }
    let done = ''
    switch (op) {
      case 'n': // keyingi holat
        if (o.status === from && paidSum(id) !== Number(rawPaid)) throw new Stop('To‘lov shu orada o‘zgargan. Kartani qaytadan ko‘ring.')
        done = advance(id, from, Number(rawAmount) || 0, by)
        break
      case 'p': // holat o'zgarmaydi, faqat pul yoziladi
        fresh()
        done = addPayment(id, Number(rawAmount), Number(rawPaid), by)
        break
      case 's': fresh(); await answer(); return void (await askSum(chat, o))
      case 'x': fresh(); await answer('Rostdan bekor qilinsinmi?'); return void (await yesNo('Ha, bekor qilinsin', 'X'))
      case 'X': done = cancel(id, from, by); break
      case 'b':
        if (undoSum(o) > 0) {
          fresh()
          await answer(`${money(undoSum(o))} yozuvi ham o‘chadi`)
          return void (await yesNo(`Ha, ${money(undoSum(o))} yozuvi ham o‘chsin`, 'B'))
        }
        done = back(id, from, by)
        break
      case 'B': done = back(id, from, by); break
      case 'o': done = reopen(id, by); break
      case 'f': await answer(); return void (await sendRx(msg, id))
      case 'k': break // "Yo'q": karta avvalgi tugmalariga qaytadi
      default: return void (await answer())
    }
    await answer(done)
    await orderChanged(id)
  } catch (e) {
    if (!(e instanceof Stop)) throw e
    await answer(e.message, true)
    if (id) await orderChanged(id)
  }
}
