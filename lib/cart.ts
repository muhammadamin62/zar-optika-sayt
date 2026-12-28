'use client'
import { createStore, uid } from './store.ts'

export type CartItem = { key: string; frameId: number; lensId: number | null }
const store = createStore<CartItem>('savat', (v): v is CartItem => {
  const i = v as CartItem
  return typeof i?.key === 'string' && Number.isInteger(i.frameId) && (i.lensId === null || Number.isInteger(i.lensId))
})

export const useCart = store.use
export const cart = {
  add: (frameId: number, lensId: number | null) => store.set([...store.get(), { key: uid(), frameId, lensId }]),
  remove: (key: string) => store.set(store.get().filter((i) => i.key !== key)),
  setLens: (key: string, lensId: number | null) => store.set(store.get().map((i) => (i.key === key ? { ...i, lensId } : i))),
  keep: (ids: Set<number>) => store.set(store.get().filter((i) => ids.has(i.frameId))),
  clear: () => store.set([]),
}
