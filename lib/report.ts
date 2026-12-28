import { all, one } from './db.ts'
import type { Status } from './const.ts'

// Kunlar Toshkent vaqti bilan hisoblanadi.
export const SALES = `SELECT date(confirmed_at, '+5 hours') AS day, total FROM orders WHERE confirmed_at IS NOT NULL AND status <> 'bekor'`
export const MONEY = `SELECT date(created_at, '+5 hours') AS day, amount FROM payments`
export type Sum = { n: number; sales: number; got: number }
export const sum = (from: string, to: string): Sum => ({
  ...one<{ n: number; sales: number }>(`SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS sales FROM (${SALES}) WHERE day BETWEEN ? AND ?`, from, to)!,
  got: one<{ got: number }>(`SELECT COALESCE(SUM(amount), 0) AS got FROM (${MONEY}) WHERE day BETWEEN ? AND ?`, from, to)!.got,
})
export const today = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10)
/** Bugun, oxirgi 7 kun va shu oy. */
export function periods(): [string, Sum][] {
  const t = today()
  const week = new Date(Date.parse(t) - 6 * 86400_000).toISOString().slice(0, 10)
  return [['Bugun', sum(t, t)], ['Oxirgi 7 kun', sum(week, t)], ['Shu oy', sum(`${t.slice(0, 7)}-01`, t)]]
}
export const debts = () =>
  all<{ id: number; name: string; status: Status; total: number; paid: number }>(
    `SELECT * FROM (SELECT o.id, o.name, o.status, o.total, (SELECT COALESCE(SUM(amount), 0) FROM payments p WHERE p.order_id = o.id) AS paid
       FROM orders o WHERE o.status NOT IN ('yangi', 'bekor')) WHERE paid < total ORDER BY id`)
