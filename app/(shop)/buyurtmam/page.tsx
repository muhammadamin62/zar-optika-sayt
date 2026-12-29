import type { Metadata } from 'next'
import { SoftLink } from '@/components/SoftLink.tsx'
import { AutoRefresh } from '@/components/AdminNav.tsx'
import { GuestLeave, GuestLogin } from '@/components/GuestLogin.tsx'
import { MyOrders } from '@/components/MyOrders.tsx'
import { payState, phoneView, STATUSES } from '@/lib/const.ts'
import { orderNo, paidSum } from '@/lib/db.ts'
import { guest, guestOrders, waiting } from '@/lib/guest.ts'
import { getT } from '@/lib/til-server.ts'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('Buyurtmam'), robots: { index: false } })

export default async function MyOrdersPage() {
  const t = await getT()
  const phone = await guest()
  const orders = phone ? guestOrders(phone) : []
  return (
    <div className="wrap">
      <h1 className="page-title">{t('Buyurtmam qayerda?')}</h1>
      <div className="my-orders">
        {phone ? (
          <section className="glass box">
            <AutoRefresh seconds={15} />
            <h2>{t('Buyurtmalarim')}</h2>
            <p className="guest">{phoneView(phone)} <GuestLeave /></p>
            {orders.length ? (
              <ul>
                {orders.map((o) => {
                  const p = payState(o.total, paidSum(o.id))
                  return (
                    <li key={o.id}>
                      <SoftLink href={`/buyurtma/${o.token}`}>
                        <strong>№ {orderNo(o.id)}<small>{t.date(o.created_at)}</small><small>{t.money(o.total)}</small></strong>
                        <span className="order-state"><b data-ready={o.status === 'tayyor' || undefined}>{t(STATUSES[o.status].label)}</b>{o.status !== 'bekor' && <i data-pay={p.key}>{t(p.text, { n: p.percent })}</i>}</span>
                      </SoftLink>
                    </li>
                  )
                })}
              </ul>
            ) : <p>{t('Bu raqamga hali buyurtma berilmagan.')}</p>}
          </section>
        ) : <GuestLogin wait={await waiting()} />}
        <MyOrders known={orders.map((o) => o.token)} />
      </div>
    </div>
  )
}
