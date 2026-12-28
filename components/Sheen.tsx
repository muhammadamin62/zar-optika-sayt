'use client'
import { useEffect } from 'react'

/** Shisha kartochkadagi yaltirash kursor ortidan yuradi. Bitta tinglovchi butun sahifaga yetadi. */
export function Sheen() {
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return
    const move = (e: PointerEvent) => {
      const el = (e.target as Element).closest?.<HTMLElement>('[data-sheen]')
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--x', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`)
      el.style.setProperty('--turn', (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) / 6.283).toFixed(3))
      el.style.setProperty('--y', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`)
    }
    document.addEventListener('pointermove', move, { passive: true })
    return () => document.removeEventListener('pointermove', move)
  }, [])
  return null
}
