// Mijoz bilan suhbat: buyurtmasiga ulash va holatini aytish.
import { all, one, run, settings, type Order } from '../db.ts'
import { customerMessage, esc, orderChanged, publicSite } from '../telegram.ts'
import { tOf } from '../til-server.ts'
import { say } from './core.ts'

/** Buyurtma sahifasidagi havola orqali kelgan mijozni buyurtmasiga bog'laydi. */
export async function follow(chat: number, key: string): Promise<boolean> {
  const o = /^[\w-]{16,64}$/.test(key) ? one<Order>('SELECT * FROM orders WHERE token = ?', key) : undefined
  if (!o) return false
  run('UPDATE orders SET customer_chat = ?, told_status = status WHERE id = ?', String(chat), o.id)
  const m = customerMessage(o)
  await say(chat, `${m.text}\n\n${tOf(o.lang)('Holat o‘zgarsa, shu yerga xabar beramiz.')}`, { reply_markup: m.reply_markup })
  await orderChanged(o.id)
  return true
}

export async function greet(chat: number) {
  const mine = all<Order>('SELECT * FROM orders WHERE customer_chat = ? ORDER BY id DESC LIMIT 3', String(chat))
  for (const o of mine.reverse()) {
    const m = customerMessage(o)
    await say(chat, m.text, { reply_markup: m.reply_markup })
  }
  if (mine.length) return
  const s = settings()
  await say(chat, [
    `Salom! Bu <b>${esc(s.shop_name)}</b> boti. Buyurtmangiz holatini shu yerda bilib turasiz.`,
    'Buning uchun saytda buyurtma bering va buyurtma sahifasidagi “Telegramda xabar olish” tugmasini bosing.',
    publicSite() && `Sayt: ${publicSite()}`, s.tg_username && `Savollar uchun: @${s.tg_username}`,
  ].filter(Boolean).join('\n\n'))
}
