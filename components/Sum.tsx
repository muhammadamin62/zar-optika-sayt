'use client'
import { useEffect, useRef, useState } from 'react'
import { useT } from './Til.tsx'

const TIME = 420
/** Summa o'zgarganda raqam sakramaydi, yangi qiymatgacha silliq sanaladi. Ekran o'quvchi faqat oxirgi qiymatni aytadi. */
export function Sum({ value }: { value: number }) {
  const { money } = useT()
  const [shown, setShown] = useState(value)
  const now = useRef(value)
  useEffect(() => {
    const from = now.current
    const show = (n: number) => { now.current = n; setShown(n) }
    if (from === value) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return show(value)
    const start = performance.now()
    let id = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - start) / TIME))
      show(k === 1 ? value : Math.round((from + (value - from) * (1 - (1 - k) ** 3)) / 1000) * 1000)
      if (k < 1) id = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(id)
  }, [value])
  return <strong><span className="sr-only">{money(value)}</span><span aria-hidden="true">{money(shown)}</span></strong>
}
