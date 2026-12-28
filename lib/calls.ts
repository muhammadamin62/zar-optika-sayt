// "Menga qo'ng'iroq qiling" so'rovlari: saytda qoldiriladi, egasiga botda tugmasi bilan boradi.
import { phoneView } from './const.ts'
import { all, now, one, run, settings, type Call } from './db.ts'
import { call, esc, token, type Btn } from './telegram.ts'

const get = (id: number) => one<Call>('SELECT * FROM calls WHERE id = ?', id)
const ago = (ms: number) => new Date(Date.now() - ms).toISOString()

function card(c: Call) {
  const lines = [
    c.done ? '✅ <b>Bog‘lanildi</b>' : '📞 <b>Qo‘ng‘iroq so‘rashdi</b>', '',
    `Ismi: ${esc(c.name)}`, `Telefon: ${esc(phoneView(c.phone).replace(/\u00a0/g, ' '))}`,
  ]
  if (c.topic) lines.push(`Mavzu: ${esc(c.topic)}`)
  const rows: Btn[][] = [[{ text: '💬 Telegramda yozish', url: `https://t.me/${c.phone}?text=${encodeURIComponent(`Salom, ${c.name}! ${settings().shop_name} do‘konidan yozyapman.`)}` }]]
  if (!c.done) rows.unshift([{ text: '✅ Bog‘landim', callback_data: `c:${c.id}`, style: 'success' }])
  return { text: lines.join('\n'), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: rows } }
}

/** Tugma ikki marta bosilsa ham bitta so'rov qoladi. */
export function addCall(name: string, phone: string, topic: string): number {
  const same = one<Call>('SELECT * FROM calls WHERE phone = ? AND topic = ? AND done = 0 AND created_at > ?', phone, topic, ago(600_000))
  return same?.id ?? Number(run('INSERT INTO calls(name, phone, topic, created_at) VALUES(?, ?, ?, ?)', name, phone, topic, now()).lastInsertRowid)
}
export const openCalls = () => all<Call>('SELECT * FROM calls WHERE done = 0 ORDER BY id')

export async function sendCall(id: number) {
  const c = get(id)
  const chat = settings().tg_chat_id
  // msg = -1: hozir yuborilyapti. Ikki joydan chaqirilsa ham xabar bitta ketadi.
  if (!c || !token() || !chat || !run('UPDATE calls SET msg = -1 WHERE id = ? AND msg = 0', id).changes) return
  try {
    const m = await call<{ message_id: number }>('sendMessage', { chat_id: chat, ...card(c) })
    run('UPDATE calls SET chat = ?, msg = ? WHERE id = ?', chat, m.message_id, id)
  } catch (e) {
    run('UPDATE calls SET msg = 0 WHERE id = ?', id)
    throw e
  }
}
export async function finishCall(id: number) {
  run('UPDATE calls SET done = 1 WHERE id = ?', id)
  const c = get(id)
  if (c && c.msg > 0 && token()) await call('editMessageText', { chat_id: c.chat, message_id: c.msg, ...card(c) }).catch(() => {}) // xabar eski yoki o'chirilgan bo'lishi mumkin
}
/** Aloqa uzilganda ketmay qolgan so'rovlarni yuboradi. */
export async function resendCalls() {
  for (const c of all<Call>('SELECT * FROM calls WHERE done = 0 AND msg = 0 AND created_at < ? ORDER BY id LIMIT 10', ago(20_000))) await sendCall(c.id)
}
