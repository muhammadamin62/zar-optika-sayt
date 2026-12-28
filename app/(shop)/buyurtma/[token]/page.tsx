import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AutoRefresh } from '@/components/AdminNav.tsx'
import { RememberOrder } from '@/components/MyOrders.tsx'
import { PayColumn } from '@/components/PayColumn.tsx'
import { CLIENT_TEXT, phoneView, rxLines, type Rx, type Status } from '@/lib/const.ts'
import { titleOf } from '@/lib/catalog.ts'
import { all, one, orderNo, paidSum, settings, type Frame, type Lens, type Order, type OrderItem } from '@/lib/db.ts'
import { getT } from '@/lib/til-server.ts'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('Buyurtmangiz'), robots: { index: false }, referrer: 'no-referrer' })

/** Ko'zoynakning yo'li. To'lov yonidagi ustunda alohida ko'rinadi. */
const STAGES: [Status, string][] = [
  ['yangi', 'Buyurtma qabul qilindi'],
  ['tasdiqlandi', 'Qo‘ng‘iroqda tasdiqlandi'],
  ['tayyorlanmoqda', 'Ko‘zoynak tayyorlanmoqda'],
  ['tayyor', 'Ko‘zoynak tayyor'],
  ['topshirildi', 'Topshirildi'],
]
export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const o = one<Order>('SELECT * FROM orders WHERE token = ?', (await params).token)
  if (!o) notFound()
  const items = all<OrderItem>('SELECT * FROM order_items WHERE order_id = ? ORDER BY id', o.id)
  const t = await getT()
  // Buyurtmada nomlar egasi uchun o'zbekcha saqlanadi, xaridorga uning tilida ko'rsatamiz.
  const frameName = (i: OrderItem) => {
    const f = t.lang === 'ru' && i.frame_id ? one<Frame>('SELECT * FROM frames WHERE id = ?', i.frame_id) : undefined
    return f ? titleOf(f, t) : t.title(i.frame_name)
  }
  const lensName = (name: string) => t.own(name, t.lang === 'ru' ? one<Lens>('SELECT * FROM lenses WHERE name = ?', name)?.name_ru : '')
  const s = settings()
  const paid = paidSum(o.id)
  const no = orderNo(o.id)
  const names = items.map((i) => frameName(i) + (i.lens_name ? ` (${lensName(i.lens_name)})` : '')).join(', ')
  const message = t('Salom! № {n} buyurtma berdim: {nomlar}. Ismim {ism}.', { n: no, nomlar: names, ism: o.name })
  // To'lov kelgan, lekin hali ustaga berilmagan: tasdiqlash tugagan, tayyorlash boshlanmagan.
  const at = o.status === 'tolov' ? 1.5 : STAGES.findIndex(([k]) => k === o.status)
  const payments = all<{ id: number; amount: number; created_at: string }>('SELECT id, amount, created_at FROM payments WHERE order_id = ? ORDER BY id', o.id)
  const over = o.status === 'topshirildi' || o.status === 'bekor'
  return (
    <div className="wrap order">
      <RememberOrder no={no} token={o.token} at={o.created_at} />
      <div className="order-main glass">
        <h1>{t('Buyurtma № {n}', { n: no })}</h1>
        <p className="lead">{t(CLIENT_TEXT[o.status])}</p>
        <div className="actions">
          {s.tg_username && (
            <a className="btn btn-main" target="_blank" rel="noreferrer" href={`https://t.me/${s.tg_username}?text=${encodeURIComponent(message)}`}>{t('Telegramda yozish')}</a>
          )}
          {s.phone && <a className="btn" href={`tel:${s.phone}`}>{phoneView(s.phone)}</a>}
        </div>
        {o.status !== 'bekor' && (
          <div className="track">
            <section>
              <h2>{t('Ko‘zoynak')}</h2>
              <ol className="stages">
                {STAGES.map(([k, label], i) => (
                  <li key={k} data-state={i < at || o.status === 'topshirildi' ? 'done' : i === at ? 'now' : 'next'} aria-current={i === at ? 'step' : undefined}>{t(label)}</li>
                ))}
              </ol>
            </section>
            <PayColumn total={o.total} paid={paid} payments={payments} confirmed={o.status !== 'yangi'} />
          </div>
        )}
        {!over && <AutoRefresh seconds={10} />}
        {!over && s.bot_username && (o.customer_chat ? (
          <p className="notify">{t('Holat o‘zgarsa, Telegramga xabar keladi.')}</p>
        ) : (
          <div className="notify">
            <p>{t('Holat o‘zgarganini Telegramda bilib turing. Tugmani bosing, keyin botda “Start” ni bosing.')}</p>
            <a className="btn" target="_blank" rel="noreferrer" href={`https://t.me/${s.bot_username}?start=${o.token}`}>{t('Telegramda xabar olish')}</a>
          </div>
        ))}
        <p className="fine">{t('Holat shu sahifada ham o‘zi yangilanadi. Keyin “Buyurtmam” bo‘limidan topasiz.')}</p>
      </div>
      <aside className="summary glass">
        <ul className="mini-lines">
          {items.map((i) => (
            <li key={i.id}>
              <div><strong>{frameName(i)}</strong><span>{t.money(i.frame_price)}</span></div>
              <div><span>{i.lens_name ? lensName(i.lens_name) : t('Linzasiz')}</span>{i.lens_price > 0 && <span>{t.money(i.lens_price)}</span>}</div>
              {i.rx_mode === 'yozma' && rxLines(JSON.parse(i.rx) as Rx, t).map((l) => <small key={l}>{l}</small>)}
              {i.rx_mode === 'rasm' && <small>{t('Retsept rasmi yuborilgan')}</small>}
              {i.rx_mode === 'bilmayman' && <small>{t('Retseptni qo‘ng‘iroqda aniqlashtiramiz')}</small>}
            </li>
          ))}
        </ul>
        <div className="sum">
          <div><span>{t('Jami')}</span><strong>{t.money(o.total)}</strong></div>
          {o.status === 'bekor' && paid > 0 && <p>{t('Qaytariladigan pul')}: {t.money(paid)}</p>}
        </div>
      </aside>
    </div>
  )
}
