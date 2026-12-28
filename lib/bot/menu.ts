// Do'kon egasining menyusi: ro'yxatlar, hisobot va qidiruv.
import { wordsWhere } from '../catalog.ts'
import { openCalls } from '../calls.ts'
import { cut, money, num, phoneView, type Status } from '../const.ts'
import { all, FRAME_CARD_SQL, orderNo, settings, type FrameCard, type Order } from '../db.ts'
import { frameTitle } from '../frame.ts'
import { searchWhere, Stop } from '../orders.ts'
import { saleState, saleText } from '../sale-rule.ts'
import { allSales, covered, toggleSale, targetText, writeSale } from '../sales.ts'
import { debts, periods } from '../report.ts'
import { esc, ICON, sendCard, type Btn } from '../telegram.ts'
import { attempt, edit, openAsk, say, type Msg, type Tap } from './core.ts'
import { sendGoods } from './goods.ts'

type List = { title: string; menu: string; statuses: Status[]; empty: string }
const LISTS: Record<string, List> = {
  yangi: { title: '🆕 Yangi buyurtmalar', menu: '🆕 Yangilar', statuses: ['yangi'], empty: 'Yangi buyurtma yo‘q.' },
  jarayonda: { title: '🔧 Jarayondagi buyurtmalar', menu: '🔧 Jarayonda', statuses: ['tasdiqlandi', 'tolov', 'tayyorlanmoqda'], empty: 'Jarayonda buyurtma yo‘q.' },
  tayyor: { title: '👓 Tayyor, mijozni kutyapti', menu: '👓 Tayyorlar', statuses: ['tayyor'], empty: 'Topshirilmagan tayyor ko‘zoynak yo‘q.' },
}
const [CALLS, GOODS, REPORT, SALES] = ['📞 Qo‘ng‘iroqlar', '📦 Tovarlar', '📊 Hisobot', '🏷 Chegirmalar']
export const MENU = {
  keyboard: [
    [{ text: LISTS.yangi.menu }, { text: LISTS.jarayonda.menu }],
    [{ text: LISTS.tayyor.menu }, { text: CALLS }],
    [{ text: GOODS }, { text: SALES }],
    [{ text: REPORT }],
  ],
  resize_keyboard: true, is_persistent: true,
}
export const COMMANDS = [
  { command: 'menu', description: 'Bosh menyu' }, { command: 'yangi', description: 'Yangi buyurtmalar' },
  { command: 'jarayonda', description: 'Jarayondagi buyurtmalar' }, { command: 'tayyor', description: 'Tayyor ko‘zoynaklar' },
  { command: 'qongiroq', description: 'Qo‘ng‘iroq so‘raganlar' }, { command: 'tovarlar', description: 'Tovarlar, narx va qoldiq' },
  { command: 'chegirma', description: 'Chegirma qo‘yish va to‘xtatish' },
  { command: 'hisobot', description: 'Savdo va tushgan pul' },
]

const orderRows = (list: Order[]): Btn[][] =>
  list.map((o) => [{ text: `${ICON[o.status]} № ${orderNo(o.id)}, ${cut(o.name, 24)}, ${num(o.total)}`, callback_data: `v:${o.id}` }])
const goodsRows = (list: FrameCard[]): Btn[][] =>
  list.map((f) => [{ text: `${f.active ? '📦' : '🙈'} ${cut(frameTitle(f), 28)}, ${num(f.price)}, ${f.stock} ta`, callback_data: `t:${f.id}:v` }])

async function menu(chat: number) {
  const n = Object.fromEntries(all<{ status: Status; n: number }>('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').map((r) => [r.status, r.n])) as Partial<Record<Status, number>>
  const count = (l: List) => l.statuses.reduce((s, k) => s + (n[k] ?? 0), 0)
  await say(chat, [
    `<b>${esc(settings().shop_name)}</b>`, '',
    `🆕 Yangi: ${count(LISTS.yangi)}`, `🔧 Jarayonda: ${count(LISTS.jarayonda)}`, `👓 Tayyor: ${count(LISTS.tayyor)}`, `📞 Qo‘ng‘iroq kutyapti: ${openCalls().length}`, '',
    'Pastdagi tugmalardan birini bosing. Buyurtma yoki tovarni topish uchun raqami, nomi, mijoz ismi yoki telefonini yozing.',
    '', '📷 Yangi oprava qo‘shish uchun rasmini shu yerga yuboring.',
  ].join('\n'), { reply_markup: MENU })
}

async function orders(chat: number, l: List) {
  const rows = all<Order>(`SELECT * FROM orders WHERE status IN (${l.statuses.map(() => '?').join(',')}) ORDER BY id`, ...l.statuses)
  if (!rows.length) return void (await say(chat, l.empty, { reply_markup: MENU }))
  const more = rows.length - 30
  await say(chat, `<b>${l.title}: ${rows.length}</b>\nOchish uchun bosing.${more > 0 ? `\nYana ${more} tasi admin panelda.` : ''}`, { reply_markup: { inline_keyboard: orderRows(rows.slice(0, 30)) } })
}

async function goods(chat: number) {
  const rows = all<FrameCard>(`${FRAME_CARD_SQL} WHERE f.sample = 0 ORDER BY f.stock > 0, f.id DESC LIMIT 40`)
  await say(chat, `<b>📦 Tovarlar: ${rows.length}${rows.length === 40 ? ', oxirgilari' : ''}</b>\nNarx va qoldiqni o‘zgartirish uchun bosing. Tugaganlari tepada.\n\n📷 Yangi oprava qo‘shish uchun rasmini yuboring.`,
    { reply_markup: rows.length ? { inline_keyboard: goodsRows(rows) } : MENU })
}

function callList(): { text: string; rows: Btn[][] } {
  const list = openCalls()
  if (!list.length) return { text: 'Qo‘ng‘iroq kutayotgan odam yo‘q.', rows: [] }
  const shown = list.slice(0, 20)
  return {
    text: [`<b>📞 Qo‘ng‘iroq kutyapti: ${list.length}</b>`, '',
      ...shown.flatMap((c) => [`<b>${esc(cut(c.name, 40))}</b>: ${esc(phoneView(c.phone).replace(/\u00a0/g, ' '))}`, c.topic && esc(cut(c.topic, 80)), '']).filter((x, i, a) => x || a[i - 1])].join('\n').trim(),
    rows: shown.map((c) => [{ text: `✅ ${cut(c.name, 24)} bilan bog‘landim`, callback_data: `c:${c.id}` }]),
  }
}
export const refreshCalls = (m: Msg) => { const l = callList(); return edit(m, l.text, l.rows) }

// ---------- Chegirmalar ----------
const QUICK = [10, 15, 20, 30]
function saleList(): { text: string; rows: Btn[][] } {
  const list = allSales().slice(0, 12)
  const live = (s: (typeof list)[number]) => ['ishlayapti', 'kutyapti'].includes(saleState(s))
  return {
    text: ['<b>🏷 Chegirmalar</b>', '',
      ...(list.length ? list.map((s) => `${live(s) ? '🟢' : '⚪️'} <b>${esc(s.name)}</b>, ${saleText(s, money)}: ${esc(targetText(s))}, ${covered(s)}`) : ['Hozir chegirma yo‘q.']), '',
      'Pastda hamma opravaga birdan chegirma qo‘yasiz. Bitta opravaga: “Tovarlar” bo‘limidan oprava kartasini oching. Vaqti, brendi yoki bo‘limi bo‘yicha: admin panelda.'].join('\n'),
    rows: [...list.map((s): Btn[] => [{ text: `${live(s) ? '⏸ To‘xtatish' : '▶️ Yoqish'}: ${cut(s.name, 22)} ${saleText(s, num)}`, callback_data: `d:${s.id}:t` }]),
      QUICK.map((n): Btn => ({ text: `−${n}%`, callback_data: `d:0:h:${n}` }))],
  }
}
export async function pressSale({ msg, answer }: Tap, [, id, op, value]: string[]) {
  const r = await attempt(() => {
    if (op === 't') return toggleSale(Number(id))
    if (op !== 'h' || !QUICK.includes(Number(value))) return ''
    if (allSales().some((s) => s.target === 'hammasi' && s.kind === 'foiz' && s.value === Number(value) && saleState(s) === 'ishlayapti')) throw new Stop('Bu chegirma allaqachon ishlayapti.')
    writeSale(null, { name: 'Chegirma', name_ru: 'Скидка', kind: 'foiz', value: Number(value), target: 'hammasi', target_value: '', starts_at: '', ends_at: '', active: 1, banner: 1 })
    return `Hamma opravaga −${value}% qo‘yildi.`
  })
  await answer(r.text, !r.ok)
  const l = saleList()
  await edit(msg, l.text, l.rows)
}

async function report(chat: number) {
  const owed = debts()
  const lines = ['<b>📊 Hisobot</b>', '']
  for (const [name, v] of periods()) lines.push(`<b>${name}</b>: ${v.n} ta buyurtma`, `Savdo ${money(v.sales)}, tushgan pul ${money(v.got)}`, '')
  lines.push(`Kutilayotgan to‘lovlar: <b>${money(owed.reduce((s, d) => s + d.total - d.paid, 0))}</b>`)
  for (const d of owed.slice(0, 15)) lines.push(`№ ${orderNo(d.id)}, ${esc(cut(d.name, 30))}: ${money(d.total - d.paid)}`)
  if (owed.length > 15) lines.push(`Yana ${owed.length - 15} ta admin panelda`)
  await say(chat, lines.join('\n'), { reply_markup: MENU })
}

export async function search(chat: number, q: string) {
  const w = searchWhere(cut(q, 60))
  const rows = all<Order>(`SELECT o.* FROM orders o WHERE ${w.sql} ORDER BY o.id DESC LIMIT 11`, ...w.args)
  const exact = rows.find((o) => String(orderNo(o.id)) === q.replace(/^№\s*/, ''))
  if (exact) return void (await sendCard(exact.id, String(chat)))
  const words = wordsWhere(cut(q, 60))
  const found = all<FrameCard>(`${FRAME_CARD_SQL} WHERE f.sample = 0 AND ${words.sql} ORDER BY f.id DESC LIMIT 11`, ...words.args)
  if (rows.length + found.length === 1) return void (rows[0] ? await sendCard(rows[0].id, String(chat)) : await sendGoods(chat, found[0].id))
  if (!rows.length && !found.length)
    return void (await say(chat, `“${esc(cut(q, 60))}” bo‘yicha buyurtma ham, tovar ham topilmadi.${openAsk() ? ' Summa yozayotgan bo‘lsangiz, summa so‘ralgan xabarga javob qilib yozing.' : ''}`, { reply_markup: MENU }))
  if (rows.length) await say(chat, `Buyurtmalar${rows.length > 10 ? ', oxirgi 10 tasi' : ''}:`, { reply_markup: { inline_keyboard: orderRows(rows.slice(0, 10)) } })
  if (found.length) await say(chat, `Tovarlar${found.length > 10 ? ', oxirgi 10 tasi' : ''}:`, { reply_markup: { inline_keyboard: goodsRows(found.slice(0, 10)) } })
}

/** Menyu tugmasi yoki buyruq bo'lsa bajaradi va true qaytaradi. */
export async function openMenu(chat: number, text: string, command?: string): Promise<boolean> {
  const list = Object.keys(LISTS).find((k) => command === k || text === LISTS[k].menu)
  if (list) await orders(chat, LISTS[list])
  else if (command === 'hisobot' || text === REPORT) await report(chat)
  else if (command === 'tovarlar' || text === GOODS) await goods(chat)
  else if (command === 'qongiroq' || text === CALLS) { const l = callList(); await say(chat, l.text, { reply_markup: l.rows.length ? { inline_keyboard: l.rows } : MENU }) }
  else if (command === 'chegirma' || text === SALES) { const l = saleList(); await say(chat, l.text, { reply_markup: { inline_keyboard: l.rows } }) }
  else if (command) await menu(chat)
  else return false
  return true
}
