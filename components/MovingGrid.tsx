'use client'
import { Children, isValidElement, useLayoutEffect, useRef } from 'react'

/** Filtr yoki tartib o'zgarganda kartochkalar sakramaydi: eski joyidan yangisiga suzib o'tadi, yangilari yumshoq paydo bo'ladi. */
export function MovingGrid({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null)
  const places = useRef(new Map<string, { x: number; y: number }>())
  const items = Children.toArray(children).filter(isValidElement)
  const order = items.map((c) => c.key).join()

  useLayoutEffect(() => {
    const list = ref.current!
    const before = places.current
    const after = new Map<string, { x: number; y: number }>()
    for (const li of list.children as HTMLCollectionOf<HTMLElement>) after.set(li.dataset.id!, { x: li.offsetLeft, y: li.offsetTop })
    places.current = after
    if (!before.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const easing = getComputedStyle(list).getPropertyValue('--ease')
    for (const li of list.children as HTMLCollectionOf<HTMLElement>) {
      const box = li.getBoundingClientRect()
      if (box.top > innerHeight * 1.5 || box.bottom < -innerHeight / 2) continue // ekrandan uzoqdagisini hech kim ko'rmaydi
      const [from, to] = [before.get(li.dataset.id!), after.get(li.dataset.id!)!]
      if (from && from.x === to.x && from.y === to.y) continue
      li.animate(from
        ? [{ transform: `translate3d(${from.x - to.x}px, ${from.y - to.y}px, 0)` }, { transform: 'none' }]
        : [{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: from ? 650 : 450, easing })
    }
  }, [order])

  // Oyna kengligi o'zgarsa, joylar qayta yoziladi: keyingi filtr noto'g'ri nuqtadan boshlanmasin.
  useLayoutEffect(() => {
    const list = ref.current!
    const seen = new ResizeObserver(() => { for (const li of list.children as HTMLCollectionOf<HTMLElement>) places.current.set(li.dataset.id!, { x: li.offsetLeft, y: li.offsetTop }) })
    seen.observe(list)
    return () => seen.disconnect()
  }, [])
  return <ul ref={ref} className="grid">{children}</ul>
}
