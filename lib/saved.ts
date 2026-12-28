'use client'
import { createStore } from './store.ts'

// Sevimli opravalar va shu telefondan berilgan buyurtmalar. Faqat xaridorning brauzerida turadi.
const favs = createStore<number>('sevimli', (v): v is number => Number.isInteger(v))
export const useFavs = favs.use
export const toggleFav = (id: number) => {
  const list = favs.get()
  favs.set(list.includes(id) ? list.filter((x) => x !== id) : [id, ...list])
}
/** Sotuvdan olingan opravalar ro'yxatda va menyudagi sonda qolmasin. */
export const keepFavs = (ids: Set<number>) => favs.set(favs.get().filter((id) => ids.has(id)))

export type MyOrder = { no: number; token: string; at: string }
const mine = createStore<MyOrder>('buyurtmalarim', (v): v is MyOrder => {
  const o = v as MyOrder
  return Number.isInteger(o?.no) && /^[\w-]{16,64}$/.test(o.token) && typeof o.at === 'string'
}, 20)
export const useMyOrders = mine.use
export const rememberOrder = (o: MyOrder) => { if (!mine.get().some((x) => x.token === o.token)) mine.set([o, ...mine.get()]) }
