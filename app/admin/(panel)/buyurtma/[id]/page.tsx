import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm.tsx'
import { AutoRefresh } from '@/components/AdminNav.tsx'
import { RxFields } from '@/components/RxFields.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { dateView, hello, money, NEXT_HINT, phoneView, prepay, rxLines, STATUSES, type Rx } from '@/lib/const.ts'
import { undoSum } from '@/lib/orders.ts'
import { all, one, orderNo, type Order, type OrderItem } from '@/lib/db.ts'
import { addMoney, advanceOrder, backOrder, cancelOrder, deletePayment, giveCode, reopenOrder, resendTelegram, saveItemRx, saveOrder } from '../../../actions.ts'

type Pay = { id: number; amount: number; created_at: string }
export default async function OrderAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const o = one<Order>('SELECT * FROM orders WHERE id = ?', Number((await params).id) || 0)
  if (!o) notFound()
  const items = all<OrderItem & { image: string | null; stock: number | null }>(
    `SELECT i.*, f.stock, (SELECT file FROM frame_images m WHERE m.frame_id = i.frame_id ORDER BY sort, id LIMIT 1) AS image
     FROM order_items i LEFT JOIN frames f ON f.id = i.frame_id WHERE i.order_id = ? ORDER BY i.id`, o.id)
  const pays = all<Pay>('SELECT * FROM payments WHERE order_id = ? ORDER BY id', o.id)
  const events = all<{ id: number; text: string; created_at: string }>('SELECT * FROM order_events WHERE order_id = ? ORDER BY id DESC', o.id)
  const paid = pays.reduce((s, p) => s + p.amount, 0)
  const left = o.total - paid
  const st = STATUSES[o.status]
  const wantsMoney = (o.status === 'tasdiqlandi' && left > 0) || (o.status === 'tayyor' && left > 0)
  const hid = <input type="hidden" name="id" value={o.id} />
  const due = Math.min(left, Math.max(0, prepay(o.total) - paid))
  const undo = undoSum(o)
  return (
    <div className="order-admin">
      <AutoRefresh seconds={10} />
      <div className="order-head">
        <Link href="/admin" className="back">Buyurtmalar</Link>
        <h1>№ {orderNo(o.id)} <span className="status" data-status={o.status}>{st.label}</span></h1>
        <p>{dateView(o.created_at)}</p>
      </div>

      <div className="col">
        <section className="panel glass">
          <h2>{o.name}</h2>
          <div className="actions">
            <a className="btn btn-main" href={`tel:${o.phone}`}>{phoneView(o.phone)}</a>
            <a className="btn" target="_blank" rel="noreferrer" href={`https://t.me/${o.phone}?text=${encodeURIComponent(hello(o, orderNo(o.id), paid))}`}>Telegramda yozish</a>
          </div>
          <p>{o.delivery === 'yetkazish' ? `Yetkazib berish: ${o.address}` : 'O‘zi olib ketadi'}</p>
          {o.comment && <p>Mijoz izohi: {o.comment}</p>}
          {o.lang === 'ru' && <p>Mijoz saytni ruscha ochgan.</p>}
          {o.customer_chat && <p>Mijoz holatni Telegramdan kuzatyapti, har o‘zgarishda xabar oladi.</p>}
          <ActionForm action={giveCode} label="Saytga kirish kodini berish" button="link">{hid}</ActionForm>
        </section>

        {items.map((i) => {
          const rx = JSON.parse(i.rx) as Rx
          const lines = rxLines(rx)
          return (
            <section key={i.id} className="panel item glass">
              {i.image && <div className="tile"><img src={`/rasm/${i.image}-s.webp`} alt="" width="160" height="120" /></div>}
              <div>
                <h2>{i.frame_name}</h2>
                <p>{money(i.frame_price)}{i.stock !== null && `, omborda ${i.stock} ta`}</p>
                <p>{i.lens_name ? `${i.lens_name}, ${money(i.lens_price)}` : 'Linzasiz, faqat oprava'}</p>
                {i.sale && <p>Chegirma: {i.sale}</p>}
                {i.rx_mode && (
                  <div className="rx-view">
                    {lines.length > 0 && <ul>{lines.map((l) => <li key={l}>{l}</li>)}</ul>}
                    {i.rx_mode === 'bilmayman' && <p className="warn">Mijoz retseptini bilmaydi. Qo‘ng‘iroqda so‘rang.</p>}
                    {i.rx_file && (
                      <a href={`/admin/retsept/${i.rx_file}.webp`} target="_blank"><img src={`/admin/retsept/${i.rx_file}.webp`} alt="Mijoz yuborgan retsept" className="rx-photo" /></a>
                    )}
                    <details>
                      <summary>{lines.length ? 'Retseptni o‘zgartirish' : 'Retseptni yozish'}</summary>
                      <ActionForm action={saveItemRx} label="Retseptni saqlash">
                        <input type="hidden" name="id" value={i.id} />
                        <RxFields prefix="rx_" value={rx} />
                      </ActionForm>
                    </details>
                  </div>
                )}
              </div>
            </section>
          )
        })}

        <section className="panel glass">
          <h2>Narx va izoh</h2>
          <ActionForm key={o.total} action={saveOrder} label="Saqlash">
            {hid}
            <label className="field"><span>Kelishilgan narx, so‘m</span><input name="total" inputMode="numeric" defaultValue={o.total} /></label>
            <label className="field"><span>O‘zingiz uchun izoh, mijoz ko‘rmaydi</span><textarea name="admin_note" rows={3} defaultValue={o.admin_note} /></label>
          </ActionForm>
        </section>
      </div>

      <div className="col col-side">
        <section className="panel next glass">
          {st.next ? (
            <>
              <h2>Keyingi qadam</h2>
              <p>{NEXT_HINT[o.status]}</p>
              <ActionForm key={`${o.status}-${left}`} action={advanceOrder} label={st.action!} button="btn btn-main">
                {hid}<input type="hidden" name="from" value={o.status} />
                {wantsMoney && (
                  <label className="field">
                    <span>Tushgan pul, so‘m</span>
                    <input name="amount" inputMode="numeric" defaultValue={o.status === 'tasdiqlandi' ? due : left} />
                  </label>
                )}
              </ActionForm>
            </>
          ) : (
            <h2>{o.status === 'bekor' ? 'Buyurtma bekor qilingan' : 'Buyurtma yakunlandi'}</h2>
          )}
          <div className="small-actions">
            {o.status !== 'yangi' && o.status !== 'bekor' && (
              <ActionForm action={backOrder} label="Orqaga qaytarish" button="link" confirm={undo ? `${money(undo)} to‘lov yozuvi ham o‘chadi. Qaytsinmi?` : 'Oldingi holatga qaytsinmi?'}>{hid}</ActionForm>
            )}
            {o.status !== 'bekor' && o.status !== 'topshirildi' && (
              <ActionForm action={cancelOrder} label="Bekor qilish" button="link link-danger" confirm="Buyurtma bekor qilinsinmi?">{hid}</ActionForm>
            )}
            {o.status === 'bekor' && <ActionForm action={reopenOrder} label="Qayta ochish" button="link" confirm="Buyurtma qayta ochilsinmi?">{hid}</ActionForm>}
          </div>
        </section>

        <section className="panel glass">
          <h2>To‘lov</h2>
          <dl className="totals">
            <div><dt>Jami</dt><dd>{money(o.total)}</dd></div>
            <div><dt>Olindi</dt><dd>{money(paid)}</dd></div>
            {o.status === 'bekor' ? (
              paid > 0 && <div className="warn"><dt>Mijozga qaytarish kerak</dt><dd>{money(paid)}</dd></div>
            ) : (
              <div><dt>Qoldi</dt><dd>{money(left)}</dd></div>
            )}
          </dl>
          {pays.length > 0 && (
            <ul className="pays">
              {pays.map((p) => (
                <li key={p.id}>
                  <span>{p.amount < 0 ? 'Qaytarildi ' : ''}{money(Math.abs(p.amount))}<small>{dateView(p.created_at)}</small></span>
                  <ActionForm action={deletePayment} label="O‘chirish" button="link" confirm="Yozuv o‘chirilsinmi?"><input type="hidden" name="id" value={p.id} /></ActionForm>
                </li>
              ))}
            </ul>
          )}
          {((o.status === 'bekor' && paid > 0) || (left > 0 && ['tolov', 'tayyorlanmoqda', 'topshirildi'].includes(o.status))) && (
            <ActionForm key={paid} action={addMoney} label={o.status === 'bekor' ? 'Qaytarildi' : 'To‘lov qo‘shish'} className="inline">
              {hid}
              <label className="field"><span>Summa, so‘m</span><input name="amount" inputMode="numeric" defaultValue={o.status === 'bekor' ? paid : ''} /></label>
            </ActionForm>
          )}
        </section>

        <section className="panel glass">
          <h2>Tarix</h2>
          <ul className="events">{events.map((e) => <li key={e.id}>{e.text}<small>{dateView(e.created_at)}</small></li>)}</ul>
          {o.tg_state !== 'yuborildi' && (
            <>
              <p className="fine">Telegram xabari: {o.tg_state || 'yuborilmoqda'}</p>
              <ActionForm action={resendTelegram} label="Telegramga yuborish" button="link">{hid}</ActionForm>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
