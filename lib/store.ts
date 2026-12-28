'use client'
import { useMemo, useSyncExternalStore } from 'react'

/** Brauzerda saqlanadigan ro'yxat. Bir oynada o'zgarsa, boshqa oynalarda ham yangilanadi. */
export function createStore<T>(key: string, valid: (v: unknown) => v is T, max = 100) {
  const listeners = new Set<() => void>()
  let memory = '[]' // brauzer localStorage bermasa ham shu sahifada ishlaydi

  const raw = () => {
    try { return localStorage.getItem(key) ?? '[]' } catch { return memory }
  }
  const parse = (s: string): T[] => {
    try {
      const v: unknown = JSON.parse(s)
      return Array.isArray(v) ? v.filter(valid) : []
    } catch { return [] }
  }
  const subscribe = (l: () => void) => {
    listeners.add(l)
    window.addEventListener('storage', l)
    return () => { listeners.delete(l); window.removeEventListener('storage', l) }
  }
  return {
    get: () => parse(raw()),
    set(items: T[]) {
      memory = JSON.stringify(items.slice(0, max))
      try { localStorage.setItem(key, memory) } catch {}
      listeners.forEach((l) => l())
    },
    use() {
      const s = useSyncExternalStore(subscribe, raw, () => '[]')
      return useMemo(() => parse(s), [s])
    },
  }
}
/** Server chizgan sahifa brauzerda jonlangach true bo'ladi. */
export const useReady = () => useSyncExternalStore(() => () => {}, () => true, () => false)
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 12)
