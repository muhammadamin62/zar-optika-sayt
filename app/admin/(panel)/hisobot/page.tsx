import Link from 'next/link'
import { SalesChart } from '@/components/SalesChart.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { dateView, money, monthName, STATUSES } from '@/lib/const.ts'
import { all, orderNo } from '@/lib/db.ts'
import { debts, MONEY, periods, SALES, sum, today, type Sum } from '@/lib/report.ts'

const shift = (ym: string, by: number) => {
  const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + by, 1))
  return d.toISOString().slice(0, 7)
}

export default async function Report({ searchParams }: { searchParams: Promise<{ oy?: string }> }) {
  await requireAdmin()
  const { oy } = await searchParams
  const nowYm = today().slice(0, 7)
  const ym = oy && /^20\d\d-(0[1-9]|1[0-2])$/.test(oy) && oy <= nowYm ? oy : nowYm
  const [from, to] = [`${ym}-01`, `${ym}-31`]
  const days = all<{ day: string } & Sum>(
    `SELECT day, SUM(n) AS n, SUM(sales) AS sales, SUM(got) AS got FROM (
       SELECT day, 1 AS n, total AS sales, 0 AS got FROM (${SALES}) UNION ALL SELECT day, 0, 0, amount FROM (${MONEY})
     ) WHERE day BETWEEN ? AND ? GROUP BY day ORDER BY day DESC`, from, to)
  const month = sum(from, to)
  const owed = debts()
  const best = all<{ frame_name: string; n: number; s: number }>(
    `SELECT i.frame_name, COUNT(*) AS n, SUM(i.frame_price + i.lens_price) AS s FROM order_items i JOIN orders o ON o.id = i.order_id
     WHERE o.status <> 'bekor' AND date(o.confirmed_at, '+5 hours') BETWEEN ? AND ? GROUP BY i.frame_name ORDER BY n DESC, s DESC LIMIT 10`, from, to)
  const Line = ({ name, v }: { name: string; v: Sum }) => <tr><th scope="row">{name}</th><td>{v.n}</td><td>{money(v.sales)}</td><td>{money(v.got)}</td></tr>
  const Head = ({ first }: { first: string }) => <thead><tr><th scope="col">{first}</th><th scope="col">Buyurtma</th><th scope="col">Savdo</th><th scope="col">Tushgan pul</th></tr></thead>
  return (
    <>
      <h1>Hisobot</h1>
      <p>Savdo: siz tasdiqlagan buyurtmalar narxi. Tushgan pul: haqiqatda olingan to‘lovlar, qaytarilgani ayirilgan.</p>
      <section className="panel glass"><table className="table"><Head first="Davr" /><tbody>{periods().map(([n, v]) => <Line key={n} name={n} v={v} />)}</tbody></table></section>

      <section className="panel glass">
        <h2>Kutilayotgan to‘lovlar: {money(owed.reduce((s, d) => s + d.total - d.paid, 0))}</h2>
        {owed.length ? (
          <table className="table">
            <thead><tr><th scope="col">Buyurtma</th><th scope="col">Holat</th><th scope="col">Olindi</th><th scope="col">Qoldi</th></tr></thead>
            <tbody>
              {owed.map((d) => (
                <tr key={d.id}>
                  <th scope="row"><Link href={`/admin/buyurtma/${d.id}`}>№ {orderNo(d.id)}, {d.name}</Link></th>
                  <td>{STATUSES[d.status].label}</td><td>{money(d.paid)}</td><td>{money(d.total - d.paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p>Hamma to‘lovlar olingan.</p>}
      </section>

      <section className="panel glass">
        <div className="title-row">
          <h2>{monthName(ym)}</h2>
          <div className="actions">
            <Link className="btn" href={`/admin/hisobot?oy=${shift(ym, -1)}`}>Oldingi oy</Link>
            {ym < nowYm && <Link className="btn" href={`/admin/hisobot?oy=${shift(ym, 1)}`}>Keyingi oy</Link>}
          </div>
        </div>
        {days.filter((d) => d.sales > 0).length > 1 && <SalesChart ym={ym} days={days} />}
        {days.length ? (
          <table className="table">
            <Head first="Kun" />
            <tbody>{days.map((d) => <Line key={d.day} name={dateView(`${d.day}T00:00:00Z`, false)} v={d} />)}</tbody>
            <tfoot><Line name="Oy bo‘yicha" v={month} /></tfoot>
          </table>
        ) : <p>Bu oyda savdo bo‘lmagan.</p>}
      </section>

      {best.length > 0 && (
        <section className="panel glass">
          <h2>Ko‘p sotilgan opravalar, {monthName(ym)}</h2>
          <table className="table">
            <thead><tr><th scope="col">Oprava</th><th scope="col">Soni</th><th scope="col">Linza bilan summa</th></tr></thead>
            <tbody>{best.map((b) => <tr key={b.frame_name}><th scope="row">{b.frame_name}</th><td>{b.n}</td><td>{money(b.s)}</td></tr>)}</tbody>
          </table>
        </section>
      )}
    </>
  )
}
