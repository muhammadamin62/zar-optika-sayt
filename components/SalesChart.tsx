import { dateView, money, num } from '@/lib/const.ts'

export type Day = { day: string; sales: number; got: number }

/** Yaxlit shkala: yarmi ham yaxlit chiqadigan eng yaqin yuqori qiymat. */
function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 3, 4, 6, 8, 10].map((k) => k * p).find((k) => k >= v)!
}
const short = (n: number) => (n >= 1e6 ? `${String(+(n / 1e6).toFixed(1)).replace('.', ',')} mln` : n >= 1000 ? `${num(n / 1000)} ming` : String(n))

/** Oy bo'yicha kunlik savdo. Aniq raqamlar pastdagi jadvalda ham bor. */
export function SalesChart({ ym, days }: { ym: string; days: Day[] }) {
  const count = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate()
  const by = new Map(days.map((d) => [d.day, d]))
  const list = Array.from({ length: count }, (_, i) => {
    const day = `${ym}-${String(i + 1).padStart(2, '0')}`
    return by.get(day) ?? { day, sales: 0, got: 0 }
  })
  const top = niceMax(Math.max(...list.map((d) => d.sales), 1))
  return (
    <figure className="chart">
      <figcaption>Kunlik savdo, so‘m</figcaption>
      <div className="chart-plot" role="img" aria-label={`Kunlik savdo diagrammasi. Eng yuqori kun ${money(Math.max(...list.map((d) => d.sales)))}.`}>
        {[1, 0.5, 0].map((k) => <span key={k} className="chart-line" style={{ bottom: `${k * 100}%` }}><i>{k ? short(top * k) : '0'}</i></span>)}
        <div className="chart-bars">
          {list.map((d, i) => (
            <div key={d.day} className="chart-day" data-side={i < count / 3 ? 'start' : i > (count * 2) / 3 ? 'end' : undefined}>
              <span className="chart-bar" style={{ height: `${(d.sales / top) * 100}%` }} />
              <span className="chart-tip"><b>{dateView(`${d.day}T00:00:00Z`, false)}</b>Savdo {money(d.sales)}<br />Tushgan pul {money(d.got)}</span>
              {(i === 0 || (i + 1) % 5 === 0) && <span className="chart-x">{i + 1}</span>}
            </div>
          ))}
        </div>
      </div>
    </figure>
  )
}
