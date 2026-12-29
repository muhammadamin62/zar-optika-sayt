// Bot bo'laklari uchun umumiy turlar va yordamchilar.
import { cut } from '../const.ts'
import { setSetting, settings } from '../db.ts'
import { Stop } from '../orders.ts'
import { call, type Btn } from '../telegram.ts'
import type { Status } from '../const.ts'

export type Chat = { id: number; type: string; title?: string; first_name?: string; last_name?: string; username?: string }
type File = { file_id: string }
export type Msg = {
  message_id: number; chat: Chat; contact?: { phone_number: string; user_id?: number }; from?: { first_name?: string }; text?: string; caption?: string
  photo?: File[]; document?: File & { mime_type?: string }; media_group_id?: string; reply_to_message?: { message_id: number }
}
export type Press = { id: string; from: { first_name?: string }; message?: Msg; data?: string }
/** Bosilgan tugma: kim, qaysi xabarda, qanday javob berish. */
export type Tap = { msg: Msg; by: string; answer: (text?: string, alert?: boolean) => Promise<unknown> }

export const say = (chat: number | string, text: string, extra: object = {}) =>
  call<{ message_id: number }>('sendMessage', { chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra })
export const edit = (m: Msg, text: string, rows: Btn[][]) =>
  call('editMessageText', { chat_id: m.chat.id, message_id: m.message_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: rows } })
    .catch((e) => { if (!/not modified/i.test(String(e))) throw e })
export const editButtons = (m: Msg, rows: Btn[][]) =>
  call('editMessageReplyMarkup', { chat_id: m.chat.id, message_id: m.message_id, reply_markup: { inline_keyboard: rows } })
export const signature = (from?: { first_name?: string }) => ` · Telegram, ${cut((from?.first_name || 'nomsiz').normalize('NFKC'), 30)}`

/** Foydalanuvchi xatosini matn qilib qaytaradi, kutilmagan xatoni esa yashirmaydi. */
export async function attempt(fn: () => string | Promise<string>): Promise<{ ok: boolean; text: string }> {
  try {
    return { ok: true, text: await fn() }
  } catch (e) {
    if (e instanceof Stop) return { ok: false, text: e.message }
    throw e
  }
}

// ---------- Savol: egasi shu xabarga javob qilib yozadi ----------
export type Ask = { msg: number; id: number } & ({ kind: 'sum'; status: Status; paid: number } | { kind: 'price' })
export async function ask(chat: number, text: string, placeholder: string, data: { id: number } & ({ kind: 'sum'; status: Status; paid: number } | { kind: 'price' })) {
  const m = await say(chat, text, { reply_markup: { force_reply: true, input_field_placeholder: placeholder } })
  setSetting('tg_ask', JSON.stringify({ msg: m.message_id, ...data }))
}
export function openAsk(): Ask | null {
  const raw = settings().tg_ask
  return raw ? ({ kind: 'sum', ...JSON.parse(raw) } as Ask) : null
}
export const closeAsk = () => setSetting('tg_ask', '')
