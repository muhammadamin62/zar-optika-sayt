// Fonda o'zi bajariladigan ishlar: kunlik zaxira nusxa va egasiga kechki hisobot.
import { cut, money, num } from './const.ts'
import { backupJob, healImages, ownerCopy } from './backup.ts'
import { one, rescued, rescueTold, run, setSetting, settings } from './db.ts'
import { openCalls } from './calls.ts'
import { frameTitle } from './frame.ts'
import { lowStock } from './goods.ts'
import { debts, sum, today } from './report.ts'
import { call, cleanError, esc, token } from './telegram.ts'

const SUMMARY_HOUR = Number(process.env.SUMMARY_HOUR ?? 20) // Toshkent vaqti

/** Kechki hisobot matni. Aytadigan gap bo'lmasa, bo'sh. */
export function daySummary(): string {
  const t = today()
  const day = sum(t, t)
  const orders = one<{ n: number }>(`SELECT COUNT(*) AS n FROM orders WHERE date(created_at, '+5 hours') = ?`, t)!.n
  const count = (status: string) => one<{ n: number }>('SELECT COUNT(*) AS n FROM orders WHERE status = ?', status)!.n
  const [fresh, ready, calls, low] = [count('yangi'), count('tayyor'), openCalls().length, lowStock()]
  const owed = debts().reduce((s, d) => s + d.total - d.paid, 0)
  if (!orders && !day.n && !day.got && !fresh && !ready && !calls) return ''
  const lines = ['<b>🌙 Bugungi yakun</b>', '', `Yangi buyurtma: ${orders} ta`, `Tasdiqlangan savdo: ${money(day.sales)}`, `Tushgan pul: <b>${money(day.got)}</b>`]
  if (owed) lines.push(`Kutilayotgan to‘lov: ${money(owed)}`)
  const todo = [fresh && `🆕 ${fresh} ta buyurtma tasdiqlashni kutyapti`, calls && `📞 ${calls} kishi qo‘ng‘irog‘ingizni kutyapti`, ready && `👓 ${ready} ta tayyor ko‘zoynak topshirilmagan`].filter(Boolean) as string[]
  if (todo.length) lines.push('', ...todo)
  if (low.length) lines.push('', '<b>Ombor</b>', ...low.slice(0, 10).map((f) => `${f.stock ? '⚠️' : '⛔️'} ${esc(cut(frameTitle(f), 40))}: ${f.stock ? `${num(f.stock)} ta qoldi` : 'tugagan'}`))
  return lines.join('\n')
}

const hour = () => new Date(Date.now() + 5 * 3600_000).getUTCHours()

async function summary() {
  const s = settings()
  if (s.tg_daily !== '1' || !token() || !s.tg_chat_id || hour() < SUMMARY_HOUR || s.tg_daily_last === today()) return
  const text = daySummary()
  if (text) await call('sendMessage', { chat_id: s.tg_chat_id, text, parse_mode: 'HTML' })
  setSetting('tg_daily_last', today())
}

/** Bazaning nusxasini egasining Telegramiga yuboradi. */
export async function sendCopy(chat: string) {
  const { name, body } = ownerCopy()
  const f = new FormData()
  f.set('chat_id', chat)
  f.set('caption', 'Bazaning zaxira nusxasi. Ichida mijozlarning telefoni va retsepti bor, uni hech kimga yubormang.')
  f.set('document', new Blob([new Uint8Array(body)]), name)
  await call('sendDocument', f, 60_000)
}
async function cloudCopy() {
  const s = settings()
  if (s.tg_backup !== '1' || !token() || !s.tg_chat_id || hour() < SUMMARY_HOUR || s.tg_backup_last === today()) return
  await sendCopy(s.tg_chat_id)
  setSetting('tg_backup_last', today())
}

const g = globalThis as unknown as { __jobs?: NodeJS.Timeout; __zaxiraOgoh?: string }
/** Zaxira olinmayotgan yoki baza tiklangan bo'lsa, egasi buni Telegramdan darhol biladi. */
async function tell(text: string) {
  const chat = settings().tg_chat_id
  if (token() && chat) await call('sendMessage', { chat_id: chat, text: `⚠️ ${text}` })
}
const tidy = () => void run(`DELETE FROM drafts WHERE created_at < ?`, new Date(Date.now() - 7 * 86400_000).toISOString())
async function safeBackup() {
  if (rescued()) { await tell(rescued()); rescueTold() }
  try {
    healImages()
    backupJob()
    g.__zaxiraOgoh = ''
  } catch (e) {
    if (g.__zaxiraOgoh !== today()) { await tell(`Zaxira nusxa olinmadi: ${cleanError(e)}`); g.__zaxiraOgoh = today() }
    throw e
  }
}

let busy = false
async function tick() {
  if (busy) return // internet sekin bo'lsa ham bitta xabar ikki marta ketmaydi
  busy = true
  for (const [name, job] of [['Zaxira nusxa', safeBackup], ['Kechki hisobot', summary], ['Telegramga nusxa', cloudCopy], ['Tozalash', tidy]] as const)
    try { await job() } catch (e) { console.error(`${name} bajarilmadi:`, cleanError(e)) }
  busy = false
}
export function startJobs() {
  clearInterval(g.__jobs)
  g.__jobs = setInterval(tick, Number(process.env.JOBS_EVERY_MS) || 60_000)
  g.__jobs.unref()
  void tick()
}
