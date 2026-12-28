'use client'
import { useLayoutEffect, useRef } from 'react'

/** Tanlangan bo'lim ostidagi shisha tomchi: tanlov o'zgarsa, yangi joyga silliq suzib o'tadi. Ota element `position: relative` bo'lishi kerak. */
export function Glider({ at }: { at: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const box = el.parentElement!
    const place = () => {
      const on = box.querySelector<HTMLElement>('[aria-current]')
      if (on) Object.assign(el.style, { width: `${on.offsetWidth}px`, height: `${on.offsetHeight}px`, transform: `translate3d(${on.offsetLeft}px, ${on.offsetTop}px, 0)` })
      el.dataset.on = on ? 'ha' : 'yoq'
    }
    place()
    const seen = new ResizeObserver(place)
    seen.observe(box)
    return () => seen.disconnect()
  }, [at])
  return <span ref={ref} className="glider" aria-hidden="true" />
}
