'use client'
import { useEffect } from 'react'

const WAIT = [800, 2500, 6000]
/** Server band bo'lib yuklanmay qolgan rasmni biroz kutib qayta so'raydi. */
export function ImageRetry() {
  useEffect(() => {
    const tries = new WeakMap<HTMLImageElement, number>()
    const again = (img: HTMLImageElement) => {
      const src = img.getAttribute('src') ?? ''
      const n = tries.get(img) ?? 0
      if (!/^\/(rasm|yuz)\//.test(src) || n >= WAIT.length) return
      tries.set(img, n + 1)
      setTimeout(() => { if (img.isConnected && img.getAttribute('src') === src) img.src = src }, WAIT[n] + Math.random() * 500)
    }
    const failed = (e: Event) => { if (e.target instanceof HTMLImageElement) again(e.target) }
    document.addEventListener('error', failed, true)
    // Dastur ishga tushguncha yiqilib bo'lgan rasmlar.
    for (const img of document.images) if (img.complete && !img.naturalWidth && img.currentSrc) again(img)
    return () => document.removeEventListener('error', failed, true)
  }, [])
  return null
}
