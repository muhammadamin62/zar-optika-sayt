import Link from 'next/link'
import { ActionForm } from '@/components/ActionForm.tsx'
import { AutoRefresh } from '@/components/AdminNav.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { openCalls } from '@/lib/calls.ts'
import { dateView, has, money, phoneView, STATUSES, type Status } from '@/lib/const.ts'
import { all, one, orderNo, settings, type Order } from '@/lib/db.ts'
import { lowStock } from '@/lib/goods.ts'
import { searchWhere } from '@/lib/orders.ts'
import { debts, sum, today } from '@/lib/report.ts'
import { botHasToken } from '@/lib/telegram.ts'
import { closeCall } from '../actions.ts'

type Row = Order & { paid: number; frames: string }

export default async function Orders({ searchParams }: { searchParams: Promise<{ holat?: string; q?: string }> }) {
  await requireAdmin()
  const { holat, q: rawQ } = await searchParams
  const q = (rawQ ?? '').trim().slice(0, 60)
  const status = has(STATUSES, holat) ? holat : null
  const where: string[] = []
  const args: (string | number)[] = []
  if (q) {
    const w = searchWhere(q)
    where.push(w.sql)
    args.push(...w.args)
  } else if (status) {
    where.push('o.status = ?')
    args.push(status)
  } else where.push(`o.status NOT IN ('topshirildi', 'bekor')`)
  const rows = all<Row>(
    `SELECT o.*, (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.order_id = o.id) AS paid,
       (SELECT GROUP_CONCAT(frame_name, ', ') FROM order_items i WHERE i.order_id = o.id) AS frames
     FROM orders o WHERE ${where.join(' AND ')} ORDER BY o.id DESC LIMIT 200`, ...args)
  const counts = Object.fromEntries(all<{ status: Status; n: number }>('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').map((r) => [r.status, r.n]))
  const s = settings()
  const samples = one<{ n: number }>('SELECT COUNT(*) AS n FROM frames WHERE sample = 1')!.n
  const todo = [
    !s.phone && 'telefon raqamingiz',
    !s.tg_username && 'Telegram username',
    (!botHasToken() || !s.tg_chat_id) && 'Telegram bot',
  ].filter(Boolean)
  const day = sum(today(), today())
  const owed = debts()
  const low = lowStock()
  const calls = openCalls()
  const home = !q && !status
  return (
    <>
      <AutoRefresh seconds={10} />
      <h1>Buyurtmalar</h1>
      {home && (
        <ul className="stats">
          <li className="glass"><Link href="/admin/hisobot"><span>Bugungi savdo</span><strong>{money(day.sales)}</strong><small>{day.n} ta buyurtma tasdiqlandi</small></Link></li>
          <li className="glass"><Link href="/admin/hisobot"><span>Bugun tushgan pul</span><strong>{money(day.got)}</strong><small>Naqd va karta birga</small></Link></li>
          <li className="glass"><Link href="/admin/hisobot"><span>Kutilayotgan to‘lov</span><strong>{money(owed.reduce((s, d) => s + d.total - d.paid, 0))}</strong><small>{owed.length} ta buyurtmada</small></Link></li>
          <li className="glass"><Link href="/admin/opravalar?qoldiq=oz"><span>Tugayotgan oprava</span><strong>{low.length} xil</strong><small>{low.filter((f) => !f.stock).length} xili butunlay tugagan</small></Link></li>
        </ul>
      )}
      {home && calls.length > 0 && (
        <section className="panel glass calls">
          <h2>Qo‘ng‘irog‘ingizni kutyapti</h2>
          <ul>
            {calls.map((c) => (
              <li key={c.id}>
                <span><strong>{c.name}</strong><small>{c.topic ? `${c.topic}, ` : ''}{dateView(c.created_at)}</small></span>
                <a className="btn btn-main" href={`tel:${c.phone}`}>{phoneView(c.phone)}</a>
                <ActionForm action={closeCall} label="Bog‘landim"><input type="hidden" name="id" value={c.id} /></ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(todo.length > 0 || samples > 0) && (
        <div className="note">
          {todo.length > 0 && <p>Hali kiritilmagan: {todo.join(', ')}. <Link href="/admin/sozlamalar">Sozlamalarni ochish</Link></p>}
          {samples > 0 && <p>Saytda {samples} ta namuna oprava turibdi. <Link href="/admin/opravalar">Opravalarni ochish</Link></p>}
        </div>
      )}
      <div className="bar">
        <div className="tabs">
          <Link href="/admin" aria-current={!status && !q ? 'page' : undefined}>Faol</Link>
          {(Object.keys(STATUSES) as Status[]).map((k) => (
            <Link key={k} href={`/admin?holat=${k}`} aria-current={status === k && !q ? 'page' : undefined}>
              {STATUSES[k].label}{counts[k] ? ` ${counts[k]}` : ''}
            </Link>
          ))}
        </div>
        <form className="search" role="search">
          <input type="search" name="q" defaultValue={q} placeholder="Ism, telefon yoki raqam" aria-label="Buyurtma qidirish" />
          <button className="btn">Qidirish</button>
        </form>
      </div>
      {rows.length ? (
        <ul className="rows glass">
          {rows.map((o) => (
            <li key={o.id}>
              <Link href={`/admin/buyurtma/${o.id}`} className="order-row" data-status={o.status}>
                <span className="order-no">№ {orderNo(o.id)}<small>{dateView(o.created_at)}</small></span>
                <span className="order-who">{o.name}<small>{phoneView(o.phone)}</small></span>
                <span className="order-what">{o.frames}</span>
                <span className="order-sum">{money(o.total)}<small>{o.paid > 0 ? `olindi ${money(o.paid)}` : 'to‘lov yo‘q'}</small></span>
                <span className="status" data-status={o.status}>{STATUSES[o.status].label}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty glass">{q ? 'Hech narsa topilmadi.' : status ? 'Bu holatda buyurtma yo‘q.' : 'Hozircha faol buyurtma yo‘q. Yangi buyurtma shu yerda o‘zi paydo bo‘ladi.'}</p>
      )}
    </>
  )
}
