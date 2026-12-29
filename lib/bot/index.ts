// Telegram botni tinglab turadi (long polling) va kelgan xabarni kerakli bo'limga uzatadi.
import { finishCall, resendCalls } from '../calls.ts'
import { cut, FLOW } from '../const.ts'
import { all, one, run, setSetting, settings, type Call } from '../db.ts'
import { call, cleanError, flushCards, notifyOrder, seenChat, tellCustomers, TgError, token } from '../telegram.ts'
import { edit, openAsk, signature, type Msg, type Press, type Tap } from './core.ts'
import { guestContact, guestStart, START } from '../guest.ts'
import { follow, greet } from './customer.ts'
import { answerPrice, fillDraft, pressDraft, pressGoods, takePhoto, tellSoldOut } from './goods.ts'
import { COMMANDS, openMenu, pressSale, refreshCalls, search } from './menu.ts'
import { answerSum, pressOrder } from './orders.ts'

type Update = { update_id: number; message?: Msg; callback_query?: Press }
type Bot = { stop: AbortController; ok: boolean; error: string }
const g = globalThis as unknown as { __bot?: Bot }
const sleep = (ms: number, stop: AbortSignal) =>
  new Promise<void>((r) => { const t = setTimeout(r, ms); stop.addEventListener('abort', () => { clearTimeout(t); r() }, { once: true }) })

async function press(p: Press) {
  const answer = (text = '', alert = false) =>
    call('answerCallbackQuery', { callback_query_id: p.id, text: cut(text, 190) || undefined, show_alert: alert }).catch(() => {}) // eski bosishlarga Telegram javob qabul qilmaydi
  const msg = p.message
  if (!msg || String(msg.chat.id) !== settings().tg_chat_id) return void (await answer('Bu tugma faqat do‘kon egasi uchun.', true))
  const tap: Tap = { msg, by: signature(p.from), answer }
  const data = (p.data ?? '').split(':')
  try {
    if (data[0] === 'g') await pressDraft(tap, data)
    else if (data[0] === 't') await pressGoods(tap, data)
    else if (data[0] === 'd') await pressSale(tap, data)
    else if (data[0] === 'c') await pressCall(tap, Number(data[1]))
    else if (data[0] === 'chiqar') await throwOut(tap)
    else await pressOrder(tap, data)
  } catch (e) {
    await answer('Xatolik bo‘ldi, qayta urinib ko‘ring.', true)
    throw e
  }
}
/** "Bu men emasman": admin panelga kirgan hamma qurilma chiqariladi. */
async function throwOut({ msg, answer }: Tap) {
  run('DELETE FROM sessions')
  run('DELETE FROM login_codes')
  run('DELETE FROM devices')
  await answer('Hamma qurilma chiqarildi', true)
  await edit(msg, '🚫 Admin paneldan hamma qurilma chiqarildi. Endi yangi parol qo‘ying: Sozlamalar, Himoya bo‘limi.', [])
}
async function pressCall({ msg, answer }: Tap, id: number) {
  await finishCall(id)
  await answer('Belgilandi')
  if (one<Call>('SELECT * FROM calls WHERE id = ?', id)?.msg !== msg.message_id) await refreshCalls(msg)
}

async function message(m: Msg) {
  const c = m.chat
  const name = c.title || [c.first_name, c.last_name].filter(Boolean).join(' ') || 'Nomsiz'
  seenChat(String(c.id), c.username ? `${name} (@${c.username})` : name)
  const text = (m.text ?? '').trim()
  const [cmd, arg = ''] = text.split(/\s+/)
  const command = /^\/([a-z]+)(@\w+)?$/i.exec(cmd)?.[1].toLowerCase()
  const direct = c.type === 'private'
  if (command === 'start' && direct && arg.startsWith(START)) return guestStart(c.id, arg.slice(START.length))
  if (m.contact && direct) return guestContact(c.id, m.contact)
  if (command === 'start' && arg && direct && (await follow(c.id, arg))) return
  if (String(c.id) !== settings().tg_chat_id) return void (direct && (await greet(c.id)))

  if (await openMenu(c.id, text, command)) return
  // Guruhda odamlar o'zaro gaplashadi va rasm tashlaydi: u yerda faqat botga atalganini olamiz.
  if ((direct || m.caption) && (await takePhoto(m))) return
  if (!text) return
  const a = openAsk()
  if (a && m.reply_to_message?.message_id === a.msg) return a.kind === 'price' ? answerPrice(c.id, text, a.id) : answerSum(c.id, text, signature(m.from), a)
  if (await fillDraft(m, text)) return
  if (direct || /^\d{4,}$/.test(text)) return search(c.id, text)
}

async function setup() {
  const me = await call<{ username: string }>('getMe', {})
  setSetting('bot_username', me.username ?? '')
  const owner = settings().tg_chat_id
  await call('setMyCommands', { commands: [{ command: 'start', description: 'Buyurtmam holati' }] })
  if (owner) await call('setMyCommands', { scope: { type: 'chat', chat_id: owner }, commands: COMMANDS }).catch((e) => { if (!(e instanceof TgError)) throw e })
}

/** Aloqa uzilib, ketmay qolgan ishlarni yakunlaydi. */
let nextRetry = 0
async function sweep() {
  await flushCards()
  await tellCustomers()
  const chat = settings().tg_chat_id
  if (!chat || Date.now() < nextRetry) return
  nextRetry = Date.now() + 60_000 // biror xabar ketmasa, bir daqiqa kutamiz
  // Faol buyurtmaning tugmali kartasi bo'lmasa (xabar ketmagan yoki eski, tugmasiz), qayta yuboramiz.
  const active = FLOW.slice(0, -1)
  const lost = all<{ id: number }>(
    `SELECT id FROM orders o WHERE status IN (${active.map(() => '?').join(',')}) AND created_at < ?
       AND NOT EXISTS (SELECT 1 FROM tg_cards c WHERE c.order_id = o.id AND c.chat = ?) ORDER BY id LIMIT 10`,
    ...active, new Date(Date.now() - 30_000).toISOString(), chat)
  for (const o of lost) if ((await notifyOrder(o.id)) !== 'yuborildi') return
  await resendCalls()
  await tellSoldOut(chat)
  nextRetry = 0
}

async function loop(me: Bot) {
  const stop = me.stop.signal
  let ready = ''
  let wait = 2000
  while (!stop.aborted) {
    if (!token()) { me.ok = false; me.error = ''; await sleep(5000, stop); continue }
    try {
      const who = `${token()}|${settings().tg_chat_id}`
      if (ready !== who) { await setup(); ready = who }
      const botId = token().split(':')[0]
      const [savedBot, saved] = settings().tg_offset.split(':')
      const ups = await call<Update[]>('getUpdates', {
        offset: savedBot === botId ? Number(saved) : undefined, timeout: 25, allowed_updates: ['message', 'callback_query'],
      }, 40_000, stop)
      me.ok = true; me.error = ''; wait = 2000
      for (const u of ups) {
        setSetting('tg_offset', `${botId}:${u.update_id + 1}`)
        try {
          if (u.callback_query) await press(u.callback_query)
          else if (u.message) await message(u.message)
        } catch (e) {
          console.error('Bot xabarni bajarmadi:', cleanError(e))
        }
      }
      await sweep()
    } catch (e) {
      if (stop.aborted) return
      me.ok = false
      me.error = e instanceof TgError && e.code === 409 ? 'Bot boshqa joyda ham ishga tushirilgan. Sayt faqat bitta joyda ishlasin.' : cleanError(e)
      await sleep(wait, stop)
      wait = Math.min(wait * 2, 30_000)
    }
  }
}

export function startBot() {
  g.__bot?.stop.abort()
  run('UPDATE calls SET msg = 0 WHERE msg = -1') // sayt yuborish o'rtasida o'chib qolgan bo'lsa
  g.__bot = { stop: new AbortController(), ok: false, error: '' }
  void loop(g.__bot)
}
