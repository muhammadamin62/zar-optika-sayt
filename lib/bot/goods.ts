// Telegramdan tovar boshqarish: rasm yuborib yangi oprava qo'shish, narx, qoldiq va ko'rinish.
import { COLORS, cut, GENDERS, has, KINDS, money, readSum, SHAPES, type Color, type Gender, type Kind, type Shape } from '../const.ts'
import { now, one, run } from '../db.ts'
import { discount, frameTitle, readGoods, type GoodsDraft } from '../frame.ts'
import { changeStock, getFrame, markSoldOutTold, newlySoldOut, setPrice, toggleFrame, writeFrame } from '../goods.ts'
import { ImageError } from '../images.ts'
import { Stop } from '../orders.ts'
import { saleText } from '../sale-rule.ts'
import { liveSales, priceFrame, toggleSale, writeSale } from '../sales.ts'
import { styles } from '../styles.ts'
import { call, download, esc, publicSite, type Btn } from '../telegram.ts'
import { ask, attempt, closeAsk, edit, say, type Msg, type Tap } from './core.ts'

const MAX_PHOTOS = 8
const EXAMPLE = 'Terra Pro 6219 C12, 320000, 3 ta, 50-17-145'
type Pick = 'shape' | 'color' | 'gender' | 'kind' | 'style'
const PICKS: Record<Pick, { title: string; of: Record<string, string | { label: string }>; row: number }> = {
  shape: { title: 'Shaklini', of: SHAPES, row: 3 }, color: { title: 'Rangini', of: COLORS, row: 3 }, gender: { title: 'Kim uchunligini', of: GENDERS, row: 2 },
  kind: { title: 'Bo‘limini', of: KINDS, row: 2 }, style: { title: 'Uslubini', get of() { return styles() }, row: 2 },
}
type Data = { photos: string[]; group: string; goods: GoodsDraft; pick?: Pick }
type Draft = { id: number; msg: number; data: Data }

const inRows = (list: Btn[], n: number): Btn[][] => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

// ---------- Yangi oprava qoralamasi ----------
const load = (where: string, ...args: (string | number)[]): Draft | undefined => {
  const r = one<{ id: number; msg: number; data: string }>(`SELECT id, msg, data FROM drafts WHERE ${where} ORDER BY id DESC LIMIT 1`, ...args)
  return r && { ...r, data: JSON.parse(r.data) as Data }
}
const latest = (chat: number) => load('chat = ? AND created_at > ?', String(chat), new Date(Date.now() - 3600_000).toISOString())
const store = (d: Draft) => run('UPDATE drafts SET msg = ?, data = ? WHERE id = ?', d.msg, JSON.stringify(d.data), d.id)

function draftView({ id, data: { goods: g, photos, pick } }: Draft): { text: string; rows: Btn[][] } {
  const size = g.lens_width ? `${g.lens_width}-${g.bridge}-${g.temple}` : 'yozilmagan, shart emas'
  const lines = [
    '<b>📷 Yangi oprava</b>', '',
    `Nomi: ${g.name ? `<b>${esc(g.name)}</b>` : '…'}`, `Narxi: ${g.price ? `<b>${money(g.price)}</b>` : '…'}`, `Omborda: ${g.stock ?? 1} ta`,
    `Shakli: ${g.shape ? SHAPES[g.shape] : '…'}`, `Rangi: ${g.color ? COLORS[g.color].label : '…'}`, `Kim uchun: ${GENDERS[g.gender ?? 'uniseks']}`,
    `Bo‘limi: ${KINDS[g.kind ?? 'optik']}`, `Uslubi: ${g.style ? (styles()[g.style]?.label ?? 'belgilanmagan') : 'belgilanmagan'}`,
    `O‘lchami: ${size}`, `Rasm: ${photos.length} ta`, '',
  ]
  const drop: Btn = { text: 'Bekor qilish', callback_data: `g:${id}:x`, style: 'danger' }
  if (!g.name || !g.price) return { text: [...lines, `✍️ <b>Nomi va narxini vergul bilan yozing</b>, masalan:\n${EXAMPLE}`].join('\n'), rows: [[drop]] }
  const step: Pick | null = pick ?? (!g.shape ? 'shape' : !g.color ? 'color' : null)
  if (step) {
    const { of, title, row } = PICKS[step]
    const options = Object.entries(of).map(([k, v]): Btn => ({ text: typeof v === 'string' ? v : v.label, callback_data: `g:${id}:${step}:${k}` }))
    return { text: [...lines, `👇 <b>${title} tanlang</b>`].join('\n'), rows: [...inRows(options, row), [drop]] }
  }
  return {
    text: [...lines, 'Hammasi to‘g‘rimi? Xato bo‘lsa, shu xabarga javob qilib to‘g‘risini yozing.'].join('\n'),
    rows: [
      [{ text: '✅ Saytga qo‘yish', callback_data: `g:${id}:y`, style: 'success' }],
      [{ text: 'Shakli', callback_data: `g:${id}:edit:shape` }, { text: 'Rangi', callback_data: `g:${id}:edit:color` }, { text: 'Kim uchun', callback_data: `g:${id}:edit:gender` }],
      [{ text: 'Bo‘limi', callback_data: `g:${id}:edit:kind` }, { text: 'Uslubi', callback_data: `g:${id}:edit:style` }],
      [drop],
    ],
  }
}
/** Yozuv kelgach karta pastga ko'chadi: egasi uni qidirib yuqoriga chiqmaydi. */
async function showDraft(chat: number, d: Draft, moveDown: boolean) {
  const v = draftView(d)
  if (d.msg && !moveDown) return void (await edit({ message_id: d.msg, chat: { id: chat, type: '' } }, v.text, v.rows))
  const old = d.msg
  d.msg = (await say(chat, v.text, { reply_markup: { inline_keyboard: v.rows } })).message_id
  store(d)
  if (old) await call('deleteMessage', { chat_id: chat, message_id: old }).catch(() => {}) // eski xabarni Telegram o'chirtirmasligi mumkin
}

const photoOf = (m: Msg) => m.photo?.at(-1)?.file_id ?? (m.document?.mime_type?.startsWith('image/') ? m.document.file_id : undefined)
/** Rasm yuborilsa, yangi oprava qoralamasi ochiladi. Albomdagi rasmlar bitta opravaga yig'iladi. */
export async function takePhoto(m: Msg): Promise<boolean> {
  const file = photoOf(m)
  if (!file) return false
  const chat = m.chat.id
  const last = latest(chat)
  const group = m.media_group_id ?? ''
  const same = last && ((group && last.data.group === group) || m.reply_to_message?.message_id === last.msg) ? last : null
  const d: Draft = same ?? {
    id: Number(run('INSERT INTO drafts(chat, data, created_at) VALUES(?, ?, ?)', String(chat), '{}', now()).lastInsertRowid),
    msg: 0, data: { photos: [], group, goods: {} },
  }
  if (d.data.photos.length < MAX_PHOTOS) d.data.photos.push(file)
  if (m.caption) Object.assign(d.data.goods, readGoods(m.caption, styles()))
  store(d)
  await showDraft(chat, d, false)
  return true
}
/** Yozuv qoralamaga tegishli bo'lsa qabul qiladi: kartaga javob, vergulli ro'yxat yoki yetishmayotgan narx. */
export async function fillDraft(m: Msg, text: string): Promise<boolean> {
  const d = latest(m.chat.id)
  if (!d) return false
  const { goods } = d.data
  const reply = m.reply_to_message?.message_id === d.msg
  const missing = !goods.name || !goods.price
  const onlyPrice = !!goods.name && !goods.price && (readSum(text) ?? 0) >= 10_000
  if (!reply && !(missing && (/[,\n]/.test(text) || onlyPrice))) return false
  Object.assign(goods, readGoods(text, styles()))
  store(d)
  await showDraft(m.chat.id, d, true)
  return true
}

async function publish(d: Draft): Promise<number> {
  const g = d.data.goods
  if (!g.name || !g.price || !g.shape || !g.color) throw new Stop('Hali hammasi to‘ldirilmagan.')
  const photos = await Promise.all(d.data.photos.map(download))
  const id = await writeFrame(null, {
    name: g.name, brand: '', code: '', price: g.price, old_price: 0, stock: g.stock ?? 1, shape: g.shape, color: g.color, gender: g.gender ?? 'uniseks',
    kind: g.kind ?? 'optik', style: g.style ?? '', name_ru: '', description_ru: '', material: '', description: '', active: 1, lens_width: g.lens_width ?? null, bridge: g.bridge ?? null, temple: g.temple ?? null,
  }, photos).catch((e) => { throw e instanceof ImageError ? new Stop(e.message) : e })
  run('DELETE FROM drafts WHERE id = ?', d.id)
  return id
}
export async function pressDraft({ msg, answer }: Tap, [, rawId, op, value]: string[]) {
  const d = load('id = ? AND chat = ?', Number(rawId), String(msg.chat.id))
  if (!d) return void (await answer('Bu qoralama yopilgan. Rasmni qaytadan yuboring.', true))
  if (op === 'x') {
    run('DELETE FROM drafts WHERE id = ?', d.id)
    await answer('Bekor qilindi')
    return void (await edit(msg, 'Yangi oprava qo‘shish bekor qilindi.', []))
  }
  if (op === 'y') {
    let id = 0
    const r = await attempt(async () => { id = await publish(d); return 'Saytga qo‘yildi' })
    await answer(r.text, !r.ok)
    if (!r.ok) return
    const v = goodsView(id)
    return void (await edit(msg, `✅ <b>Saytga qo‘yildi</b>\n\n${v.text}`, v.rows))
  }
  if (op === 'edit' && has(PICKS, value)) d.data.pick = value
  else {
    if (op === 'shape' && has(SHAPES, value)) d.data.goods.shape = value as Shape
    else if (op === 'color' && has(COLORS, value)) d.data.goods.color = value as Color
    else if (op === 'gender' && has(GENDERS, value)) d.data.goods.gender = value as Gender
    else if (op === 'kind' && has(KINDS, value)) d.data.goods.kind = value as Kind
    else if (op === 'style' && has(styles(), value)) d.data.goods.style = value
    delete d.data.pick
  }
  store(d)
  await answer()
  await showDraft(msg.chat.id, d, false)
}

// ---------- Mavjud oprava kartasi ----------
/** Faqat shu opravaga qo'yilgan, hozir ishlayotgan chegirma. */
const ownSale = (id: number) => liveSales().find((s) => s.target === 'tanlangan' && s.target_value === String(id))
const CUTS = [5, 10, 15, 20, 30, 50]
function goodsView(id: number): { text: string; rows: Btn[][] } {
  const f = getFrame(id)
  const off = discount(f.price, f.old_price)
  const now1 = priceFrame(f)
  const own = ownSale(id)
  const text = [
    `<b>${esc(frameTitle(f))}</b>`,
    `Narxi: <b>${money(f.price)}</b>${off ? ` (eskisi ${money(f.old_price)}, −${off}%)` : ''}`,
    now1.sale ? `🏷 Hozir saytda: <b>${money(now1.price)}</b> (${esc(now1.sale.name)}, ${saleText(now1.sale, money)})` : '',
    `Omborda: <b>${f.stock ? `${f.stock} ta` : 'tugagan'}</b>`,
    `${SHAPES[f.shape]}, ${COLORS[f.color].label.toLowerCase()}`,
    f.active ? '👁 Saytda ko‘rinyapti' : '🙈 Saytdan yashirilgan',
  ].filter(Boolean).join('\n')
  const rows: Btn[][] = [
    [{ text: '➖ 1 ta', callback_data: `t:${id}:-` }, { text: '➕ 1 ta', callback_data: `t:${id}:+` }],
    [{ text: '💵 Narxini o‘zgartirish', callback_data: `t:${id}:p` }, own ? { text: '🏷 Chegirmani olish', callback_data: `t:${id}:e` } : { text: '🏷 Chegirma', callback_data: `t:${id}:s` }],
    [{ text: f.active ? '🙈 Yashirish' : '👁 Saytda ko‘rsatish', callback_data: `t:${id}:h` }],
  ]
  if (publicSite()) rows.push([{ text: 'Saytda ochish', url: `${publicSite()}/oprava/${f.slug}` }])
  return { text, rows }
}
export async function sendGoods(chat: number, id: number) {
  const v = goodsView(id)
  await say(chat, v.text, { reply_markup: { inline_keyboard: v.rows } })
}

export async function pressGoods({ msg, answer }: Tap, [, rawId, op, value]: string[]) {
  const id = Number(rawId)
  const r = await attempt(async () => {
    const f = getFrame(id)
    if (op === '+' || op === '-') return changeStock(id, op === '+' ? 1 : -1)
    if (op === 'h') return toggleFrame(id)
    if (op === 'd') { // narx tushirilgach: eskisini chizib ko'rsatish
      if (!(Number(value) > f.price)) throw new Stop('Narx shu orada o‘zgargan.')
      run('UPDATE frames SET old_price = ? WHERE id = ?', Number(value), id)
      return 'Saytda eski narx chizilgan holda ko‘rinadi.'
    }
    if (op === 'c' && CUTS.includes(Number(value))) {
      const s = ownSale(id)
      if (s) toggleSale(s.id)
      writeSale(null, { name: 'Maxsus narx', name_ru: 'Специальная цена', kind: 'foiz', value: Number(value), target: 'tanlangan', target_value: String(id), starts_at: '', ends_at: '', active: 1, banner: 0 })
      return `−${value}% qo‘yildi: ${money(priceFrame(f).price)}`
    }
    if (op === 'e') {
      const s = ownSale(id)
      if (!s) throw new Stop('Bu chegirma allaqachon olingan.')
      toggleSale(s.id)
      return 'Chegirma olindi, asl narx qaytdi.'
    }
    return ''
  })
  await answer(r.text, !r.ok)
  if (!r.ok) return
  if (op === 's') return void (await edit(msg, `${goodsView(id).text}\n\n👇 <b>Necha foiz chegirma?</b>`, [...inRows(CUTS.map((n): Btn => ({ text: `−${n}%`, callback_data: `t:${id}:c:${n}` })), 3), [{ text: 'Orqaga', callback_data: `t:${id}:k` }]]))
  if (op === 'v') return sendGoods(msg.chat.id, id)
  if (op === 'p') {
    const f = getFrame(id)
    return ask(msg.chat.id, `${esc(frameTitle(f))}: hozir ${money(f.price)}. Yangi narxi qancha?\nShu xabarga javob qilib yozing.`, 'Masalan 320000', { kind: 'price', id })
  }
  const v = goodsView(id)
  await edit(msg, v.text, v.rows)
}
export async function answerPrice(chat: number, raw: string, id: number) {
  const price = readSum(raw)
  if (!price) return void (await say(chat, `“${esc(cut(raw, 40))}” tushunarsiz. Narxni raqam bilan yozing, masalan 320000, va o‘sha xabarga javob qiling.`))
  let old = 0
  const r = await attempt(() => { old = getFrame(id).price; return setPrice(id, price) })
  if (!r.ok) return void (await say(chat, `❗ ${esc(r.text)}`))
  closeAsk()
  const cheaper: Btn[][] = price < old ? [[{ text: '🏷 Eski narxni chizib ko‘rsatish', callback_data: `t:${id}:d:${old}` }]] : []
  const v = goodsView(id)
  await say(chat, `✅ ${esc(r.text)}\n\n${v.text}`, { reply_markup: { inline_keyboard: [...cheaper, ...v.rows] } })
}

/** Sotuvdan keyin tugagan opravalar haqida bir marta xabar beradi. */
export async function tellSoldOut(chat: string) {
  for (const f of newlySoldOut()) {
    const v = goodsView(f.id)
    await say(chat, `⛔️ <b>Omborda tugadi</b>, saytda “Hozir yo‘q” deb turibdi.\n\n${v.text}`, { reply_markup: { inline_keyboard: v.rows } })
    markSoldOutTold(f.id)
  }
}
