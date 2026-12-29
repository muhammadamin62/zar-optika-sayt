// Brauzerda ham, serverda ham ishlatiladigan ro'yxatlar va formatlash.

export const PREPAY = 50 // oldindan to'lov, foizda

export const SHAPES = {
  dumaloq: 'Dumaloq',
  oval: 'Oval',
  kvadrat: 'Kvadrat',
  tortburchak: 'To‘rtburchak',
  mushuk: 'Mushuk ko‘z',
  aviator: 'Aviator',
} as const
export type Shape = keyof typeof SHAPES

/** Do'kon bo'limi. */
export const KINDS = { optik: 'Optik ko‘zoynak', quyosh: 'Quyoshdan himoya' } as const
export type Kind = keyof typeof KINDS

/** Boshlang'ich uslublar. Bazaga bir marta yoziladi, keyin ro'yxatni egasi admin panelda yuritadi (lib/styles.ts). */
export const FIRST_STYLES = {
  klassik: { label: 'Klassik', hint: 'Har kiyimga yarashadi' },
  ish: { label: 'Ishbilarmon', hint: 'Ofis va uchrashuvlar uchun' },
  zamonaviy: { label: 'Zamonaviy', hint: 'Shaffof va yorqin gardishlar' },
  nafis: { label: 'Nafis', hint: 'Yupqa metall, mayda bezaklar' },
  retro: { label: 'Retro', hint: 'Aviator va dumaloq shakllar' },
} as const
export type Style = string

/** hex: haqiqiy rangi. */
export const COLORS = {
  qora: { label: 'Qora', hex: '#1d2022' },
  havana: { label: 'Toshbaqa naqsh', hex: '#8a4f22' },
  jigarrang: { label: 'Jigarrang', hex: '#5a3826' },
  tilla: { label: 'Tillarang', hex: '#c39a45' },
  kumush: { label: 'Kumushrang', hex: '#a3abb1' },
  kulrang: { label: 'Kulrang', hex: '#737a80' },
  shaffof: { label: 'Shaffof', hex: '#d5dcdd' },
  kok: { label: 'Ko‘k', hex: '#28477a' },
  yashil: { label: 'Yashil', hex: '#2f5a45' },
  qizil: { label: 'Qizil', hex: '#9c2f36' },
  pushti: { label: 'Pushti', hex: '#d495a0' },
} as const
export type Color = keyof typeof COLORS

export const GENDERS = {
  uniseks: 'Hammaga',
  ayol: 'Ayollar uchun',
  erkak: 'Erkaklar uchun',
  bola: 'Bolalar uchun',
  kompyuter: 'Anti kompyuter',
} as const
export type Gender = keyof typeof GENDERS
/**
 * Oprava "Kim uchun" bo'limiga tushadimi. "Hammaga" va "Anti kompyuter" ayollarda ham, erkaklarda ham ko'rinadi.
 * "Anti kompyuter" bo'limiga egasi shu nomli uslub bergan opravalar ham kiradi.
 */
export const isFor = (f: { gender: string; style: string }, who: string) =>
  f.gender === who || (who === 'kompyuter' ? f.style === 'anti-komputer' : who !== 'bola' && (f.gender === 'uniseks' || f.gender === 'kompyuter'))

// Yuz shakliga qarab qaysi oprava shakllari ko'rsatiladi.
export const FACES: Record<string, { label: string; shapes: Shape[] }> = {
  oval: { label: 'Oval yuz', shapes: ['dumaloq', 'oval', 'kvadrat', 'tortburchak', 'mushuk', 'aviator'] },
  dumaloq: { label: 'Dumaloq yuz', shapes: ['kvadrat', 'tortburchak', 'mushuk'] },
  kvadrat: { label: 'Kvadrat yuz', shapes: ['dumaloq', 'oval', 'aviator'] },
  yurak: { label: 'Yuraksimon yuz', shapes: ['oval', 'dumaloq', 'aviator'] },
  uzun: { label: 'Uzunchoq yuz', shapes: ['kvadrat', 'aviator', 'dumaloq'] },
}

export const PRICE_RANGES: Record<string, { label: string; min: number; max: number }> = {
  a: { label: '150 000 gacha', min: 0, max: 150_000 },
  b: { label: '150 000 – 300 000', min: 150_001, max: 300_000 },
  c: { label: '300 000 dan yuqori', min: 300_001, max: Number.MAX_SAFE_INTEGER },
}

/** Oprava kattaligi linza eniga qarab aniqlanadi. */
export const SIZES = {
  kichik: { label: 'Kichik', hint: '49 mm gacha', min: 0, max: 49 },
  orta: { label: 'O‘rta', hint: '50–53 mm', min: 50, max: 53 },
  katta: { label: 'Katta', hint: '54 mm dan', min: 54, max: 99 },
} as const
export type Size = keyof typeof SIZES
export const sizeOf = (lensWidth: number | null) =>
  lensWidth ? (Object.keys(SIZES) as Size[]).find((k) => lensWidth >= SIZES[k].min && lensWidth <= SIZES[k].max) : undefined

export const STATUSES = {
  yangi: { label: 'Yangi', next: 'tasdiqlandi', action: 'Tasdiqlash' },
  tasdiqlandi: { label: 'Tasdiqlandi', next: 'tolov', action: 'To‘lov tushdi' },
  tolov: { label: 'Oldindan to‘landi', next: 'tayyorlanmoqda', action: 'Tayyorlashga berish' },
  tayyorlanmoqda: { label: 'Tayyorlanmoqda', next: 'tayyor', action: 'Ko‘zoynak tayyor' },
  tayyor: { label: 'Tayyor', next: 'topshirildi', action: 'Mijozga topshirildi' },
  topshirildi: { label: 'Topshirildi', next: null, action: null },
  bekor: { label: 'Bekor qilingan', next: null, action: null },
} as const
export type Status = keyof typeof STATUSES
export const FLOW: Status[] = ['yangi', 'tasdiqlandi', 'tolov', 'tayyorlanmoqda', 'tayyor', 'topshirildi']

/** Mijozga ko'rinadigan izoh: buyurtma sahifasida ham, Telegram xabarida ham. */
export const CLIENT_TEXT: Record<Status, string> = {
  yangi: 'Buyurtma qabul qilindi. Tez orada qo‘ng‘iroq qilib, uni tasdiqlaymiz. To‘lovni shundan keyin qilasiz.',
  tasdiqlandi: 'Buyurtma tasdiqlandi. Oldindan to‘lov kelgach, ko‘zoynakni tayyorlashni boshlaymiz.',
  tolov: 'To‘lovingiz keldi, rahmat. Ko‘zoynakni tayyorlashga beramiz.',
  tayyorlanmoqda: 'Ko‘zoynagingiz tayyorlanmoqda. Tayyor bo‘lsa, xabar beramiz.',
  tayyor: 'Ko‘zoynagingiz tayyor.',
  topshirildi: 'Ko‘zoynak sizga topshirilgan. Rahmat!',
  bekor: 'Bu buyurtma bekor qilingan. Savolingiz bo‘lsa, bizga yozing.',
}
/** Do'kon egasiga keyingi qadam bo'yicha eslatma. */
export const NEXT_HINT: Partial<Record<Status, string>> = {
  yangi: 'Mijozga qo‘ng‘iroq qiling, retsept va narxni aniqlang. Tasdiqlansa, oprava ombordan ajratiladi.',
  tasdiqlandi: 'Karta raqamini Telegramda yuboring. Pul tushganini bank ilovasida ko‘rib, summani belgilang.',
  tolov: 'Linzani kesishga bering.',
  tayyorlanmoqda: 'Ko‘zoynak tayyor bo‘lsa, belgilang va mijozga xabar bering.',
  tayyor: 'Topshirayotganda qolgan pulni oling.',
}
/** Mijozga Telegramda yozishda tayyor turadigan matn. */
export function hello(o: { name: string; status: Status; total: number }, no: number, paid: number) {
  const start = `Salom, ${o.name}! № ${no} buyurtmangiz`
  if (o.status === 'tayyor') return `${start} tayyor.${o.total > paid ? ` Qolgan to‘lov ${money(o.total - paid)}.` : ''}`
  if (o.status === 'yangi' || o.status === 'tasdiqlandi') return `${start} bo‘yicha yozyapman. Jami ${money(o.total)}, oldindan to‘lov ${money(prepay(o.total))}.`
  return `${start} bo‘yicha yozyapman.`
}

export const RX_MODES = {
  yozma: 'Retseptni yozaman',
  rasm: 'Retsept rasmini yuklayman',
  bilmayman: 'Bilmayman, qo‘ng‘iroqda aytaman',
} as const
export type RxMode = keyof typeof RX_MODES
/** Quyosh ko'zoynagi linzasi almashtirilmasa, buyurtmada shunday yoziladi. */
export const OWN_LENS = 'O‘zining quyosh linzasi'

export type Rx = {
  od_sph?: string; od_cyl?: string; od_ax?: string
  os_sph?: string; os_cyl?: string; os_ax?: string
  pd?: string; add?: string
}

/** Nomdan sahifa manzili yasaydi: G‘ijduvon Klassik -> gijduvon-klassik */
export const slugify = (s: string) =>
  s.toLowerCase().replace(/[‘’'`ʻʼ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'oprava'

/** Matnni qisqartiradi, emoji va bezakli harflarni o'rtasidan kesmaydi. */
export const cut = (s: string, n: number) => [...s].slice(0, n).join('')

export const has = <T extends object>(o: T, k: unknown): k is keyof T =>
  typeof k === 'string' && Object.hasOwn(o, k)

const NBSP = '\u00a0'
export const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP)
export const money = (n: number) => `${num(n)}${NBSP}so‘m`
/** "300 000", "300.000 so'm" yoki "300 ming" yozuvini songa aylantiradi. */
export function readSum(raw: string): number | null {
  const m = /^(\d[\d\s\u00a0.,]*?)\s*(ming|k)?\s*(so.?m|sum)?$/i.exec(raw.trim())
  const d = m?.[1].replace(/\D/g, '')
  return d && d.length <= 10 ? Number(d) * (m![2] ? 1000 : 1) : null
}
/** Oldindan to'lov, ming so'mgacha yaxlitlanadi. */
export const prepay = (total: number) =>
  Math.min(total, Math.ceil((total * PREPAY) / 100 / 1000) * 1000)

/** To'lov holati (text: tarjima uchun, ichida {n} foiz): mijoz sahifasi, "Buyurtmam" ro'yxati va Telegram xabari bitta qoidadan foydalanadi. */
export function payState(total: number, paid: number) {
  const left = Math.max(0, total - paid)
  if (paid <= 0) return { key: 'yoq', label: 'To‘lov kutilmoqda', text: 'To‘lov kutilmoqda', percent: 0, left } as const
  if (!left) return { key: 'toliq', label: 'To‘liq to‘landi', text: 'To‘liq to‘landi', percent: 100, left } as const
  // Yarmi ming so'mgacha yaxlitlanadi, shuning uchun aynan oldindan to'lov kelsa, 50% deb yozamiz.
  const percent = paid === prepay(total) ? PREPAY : Math.max(1, Math.min(99, Math.round((paid / total) * 100)))
  return { key: 'qisman', label: `${percent}% to‘landi`, text: '{n}% to‘landi', percent, left } as const
}

export function phoneView(p: string) {
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(p)
  return m ? `+998${NBSP}${m[1]}${NBSP}${m[2]}-${m[3]}-${m[4]}` : p
}

/** Telefonni +998901234567 ko'rinishiga keltiradi, xato bo'lsa null. */
export function phoneNorm(raw: string): string | null {
  const plus = raw.trim().startsWith('+')
  const d = raw.replace(/\D/g, '')
  if (d.length === 9) return `+998${d}`
  if (d.length === 12 && d.startsWith('998')) return `+${d}`
  if (plus && !d.startsWith('998') && d.length >= 10 && d.length <= 15) return `+${d}`
  return null
}

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
export const monthName = (ym: string) => `${ym.slice(0, 4)}-yil ${MONTHS[Number(ym.slice(5, 7)) - 1]}`
/** Bazadagi UTC vaqtni Toshkent vaqti (UTC+5) qilib ko'rsatadi. */
export function dateView(iso: string, time = true) {
  const d = new Date(Date.parse(iso) + 5 * 3600_000)
  const day = `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}`
  if (!time) return day
  return `${day}, ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}

export function rxLines(rx: Rx, t: (s: string) => string = (s) => s): string[] {
  const eye = (n: string, s?: string, c?: string, a?: string) =>
    s || c || a ? `${n}: SPH ${s || '0.00'}${c ? `, CYL ${c}` : ''}${a ? `, AX ${a}` : ''}` : ''
  return [
    eye(t('O‘ng ko‘z'), rx.od_sph, rx.od_cyl, rx.od_ax),
    eye(t('Chap ko‘z'), rx.os_sph, rx.os_cyl, rx.os_ax),
    rx.pd ? `PD: ${rx.pd} ${t('mm')}` : '',
    rx.add ? `ADD: ${rx.add}` : '',
  ].filter(Boolean)
}
