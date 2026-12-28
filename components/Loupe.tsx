'use client'
import { useEffect, useRef } from 'react'

const ZOOM = 2.4
/** Rasm ustida yuradigan shisha lupa: opravaning mayda joylari ko'rinadi. Telefonda barmoqni yon tomonga suring. */
export function Loupe({ src }: { src: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    const box = el.parentElement!
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    let [x, y, gx, gy, id] = [0, 0, 0, 0, 0]
    const put = () => {
      const r = el.offsetWidth / 2
      el.style.transform = `translate3d(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px, 0) scale(var(--in))`
      const img = el.firstElementChild as HTMLElement
      img.style.width = `${box.clientWidth}px`
      img.style.transform = `translate3d(${(r - x * ZOOM).toFixed(1)}px, ${(r - y * ZOOM).toFixed(1)}px, 0) scale(${ZOOM})`
    }
    const step = () => {
      x += (gx - x) * 0.22
      y += (gy - y) * 0.22
      put()
      id = Math.hypot(gx - x, gy - y) > 0.2 ? requestAnimationFrame(step) : 0
    }
    const move = (e: PointerEvent) => {
      const r = box.getBoundingClientRect()
      gx = e.clientX - r.left
      gy = e.clientY - r.top - (e.pointerType === 'touch' ? 70 : 0) // barmoq lupani to'smasin
      if (!el.dataset.on || calm) { x = gx; y = gy; put() }
      el.dataset.on = 'ha'
      if (!id && !calm) id = requestAnimationFrame(step)
    }
    const hide = () => { delete el.dataset.on }
    box.addEventListener('pointermove', move, { passive: true })
    for (const t of ['pointerleave', 'pointerup', 'pointercancel']) box.addEventListener(t, hide)
    return () => {
      cancelAnimationFrame(id)
      box.removeEventListener('pointermove', move)
      for (const t of ['pointerleave', 'pointerup', 'pointercancel']) box.removeEventListener(t, hide)
    }
  }, [])
  return <div ref={ref} className="loupe" aria-hidden="true"><img src={src} alt="" /></div>
}
