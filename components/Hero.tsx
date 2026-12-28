'use client'
import { useEffect, useMemo, useRef } from 'react'
import { geometry } from '@/lib/frame-art.ts'
import { useT } from './Til.tsx'

type View = { id: string; w: number; h: number; size: number; lens: number; gap: number; rim: number; reach: number; rise: number; hold: number; lines: string[]; ru: string[]; ruSize: number }
const VIEWS: View[] = [
  { id: 'keng', w: 1200, h: 330, size: 116, lens: 288, gap: 56, rim: 0.066, reach: 0.27, rise: 0, hold: 1, lines: ['Dunyoni aniq ko‘ring'], ru: ['Увидьте мир чётко'], ruSize: 116 },
  { id: 'tor', w: 600, h: 330, size: 108, lens: 216, gap: 40, rim: 0.066, reach: 0.075, rise: 0.21, hold: 2.4, lines: ['Dunyoni', 'aniq ko‘ring'], ru: ['Увидьте', 'мир чётко'], ruSize: 104 },
]
const ZOOM = 1.07 // linza ichidagi yozuv haqiqiy linzadagidek biroz kattaroq
const IDLE = 2500 // kursor shuncha ms qimirlamasa, ko'zoynak yana o'zi suzadi
const percent = (n: number) => `${(n * 100).toFixed(3)}%`

/**
 * Sarlavha xira ko'rinadi, ko'zoynak ichidan esa aniq. Ko'zoynak kursor yoki barmoq ortidan yuradi, bo'sh turganda o'zi suzadi.
 * Harakatda faqat `transform` o'zgaradi: xira yozuv ham, soya ham bir marta chiziladi, shuning uchun sekin telefonda ham silliq.
 */
function Sight({ v: view, ru }: { v: View; ru: boolean }) {
  const v = useMemo(() => (ru ? { ...view, lines: view.ru, size: view.ruSize } : view), [view, ru])
  const root = useRef<HTMLDivElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const sharp = useRef<SVGSVGElement>(null)
  const coat = useRef<HTMLElement>(null)
  const frame = useRef<SVGSVGElement>(null)
  const g = geometry('kvadrat', v.lens, v.gap, false)
  const rim = v.lens * v.rim
  const bw = g.width + rim * 3

  useEffect(() => {
    const [box, glass, words, shine, body] = [root.current!, lens.current!, sharp.current!, coat.current!, frame.current!]
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    let [x, speed, goal, id, last, touched] = [calm && !v.rise ? 0 : -v.reach * 0.8, 0, 0, 0, 0, 0]
    let start = performance.now()
    let [width, height] = [box.clientWidth, box.clientHeight]

    const put = () => {
      const dx = x * width
      const dy = (x / v.reach) * v.rise * height
      const tilt = Math.max(-6, Math.min(6, speed * 7))
      const move = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`
      glass.style.transform = move
      body.style.transform = move
      words.style.transform = `rotate(${(-tilt).toFixed(2)}deg) scale(${ZOOM}) translate3d(${(-dx).toFixed(2)}px, ${(-dy).toFixed(2)}px, 0)`
      shine.style.transform = `translate3d(${(-dx * 0.75).toFixed(2)}px, 0, 0)`
    }
    const step = (t: number) => {
      const dt = Math.min(0.032, (t - last) / 1000) / 2
      last = t
      if (t - touched > IDLE) goal = Math.max(-1, Math.min(1, Math.sin((t - start) / 2600) * v.hold)) * v.reach * 0.8
      for (let i = 0; i < 2; i++) { // prujina: tortadi va so'ndiradi
        speed += ((goal - x) * 46 - speed * 11.5) * dt
        x += speed * dt
      }
      if (!document.querySelector('dialog[open]')) put() // xira oyna ortida harakat ko'rinmaydi, faqat quvvat yeydi
      id = requestAnimationFrame(step)
    }
    const move = (e: PointerEvent) => {
      const r = box.getBoundingClientRect()
      goal = Math.max(-v.reach, Math.min(v.reach, (e.clientX - r.left) / r.width - 0.5))
      touched = performance.now()
      start = touched + IDLE - Math.asin(goal / v.reach) * 2600 // o'zi suza boshlaganda shu joydan davom etadi
      if (calm) { x = goal; put() }
    }
    const size = new ResizeObserver(() => { width = box.clientWidth; height = box.clientHeight; put() })
    size.observe(box)
    // Ekranda ko'rinmayotganda harakat to'xtaydi, batareya sarflanmaydi.
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(id)
      if (e.isIntersecting && !calm) { last = performance.now(); id = requestAnimationFrame(step) }
    })
    seen.observe(box)
    box.addEventListener('pointermove', move, { passive: true })
    box.addEventListener('pointerdown', move, { passive: true })
    return () => { cancelAnimationFrame(id); size.disconnect(); seen.disconnect(); box.removeEventListener('pointermove', move); box.removeEventListener('pointerdown', move) }
  }, [v])

  const text = v.lines.map((line, i) => (
    <text key={line} x={v.w / 2} y={v.h / 2 + v.size * (0.34 + (i - (v.lines.length - 1) / 2) * 1.02)} textAnchor="middle" fontSize={v.size} fontWeight="700" letterSpacing={-v.size * 0.03}>{line}</text>
  ))
  const id = (s: string) => `${s}-${v.id}`
  const rims = g.left + g.right
  const body = rims + g.bridge + g.ends
  const over = { width: percent(bw / v.w), left: percent((1 - bw / v.w) / 2) }
  return (
    <div ref={root} className={`sight sight-${v.id}`} style={{ aspectRatio: `${v.w} / ${v.h}` }} aria-hidden="true">
      <svg className="sight-blur" viewBox={`0 0 ${v.w} ${v.h}`}>
        <clipPath id={id('c')} clipPathUnits="objectBoundingBox"><path d={rims} transform={`scale(${1 / bw} ${1 / v.h}) translate(${bw / 2} ${v.h / 2})`} /></clipPath>
        <filter id={id('b')} x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation={v.size * 0.075} /></filter>
        <g filter={`url(#${id('b')})`}>{text}</g>
      </svg>
      <div ref={lens} className="sight-lens" style={{ ...over, clipPath: `url(#${id('c')})` }}>
        <svg ref={sharp} viewBox={`0 0 ${v.w} ${v.h}`} style={{ width: percent(v.w / bw), left: percent((1 - v.w / bw) / 2) }}>{text}</svg>
        <i ref={coat} className="sight-coat" />
      </div>
      <svg ref={frame} className="sight-frame" style={over} viewBox={`${-bw / 2} ${-v.h / 2} ${bw} ${v.h}`}>
        <defs>
          <filter id={id('d')} x="-10%" y="-20%" width="120%" height="160%"><feDropShadow dx="0" dy={v.lens * 0.06} stdDeviation={v.lens * 0.05} floodColor="#0b3f57" floodOpacity="0.4" /></filter>
          <linearGradient id={id('g')} x1="0" y1="0" x2="1" y2="0.5">
            <stop offset="0" stopColor="#b9ffe6" /><stop offset="0.2" stopColor="#ffffff" /><stop offset="0.38" stopColor="#9fdcff" /><stop offset="0.52" stopColor="#ffffff" /><stop offset="0.7" stopColor="#b7c4ff" /><stop offset="0.86" stopColor="#ffffff" /><stop offset="1" stopColor="#86f0c9" />
          </linearGradient>
        </defs>
        <path d={body} stroke="#2f7f94" strokeWidth={rim + 3} filter={`url(#${id('d')})`} />
        <path d={body} stroke={`url(#${id('g')})`} strokeWidth={rim} />
        <path d={rims + g.bridge} stroke="#3d9fc0" strokeWidth={rim * 0.24} opacity="0.4" transform={`translate(0 ${rim * 0.26})`} />
        <path d={rims + g.bridge} stroke="#fff" strokeWidth={rim * 0.26} transform={`translate(0 ${-rim * 0.18})`} />
      </svg>
    </div>
  )
}

export function Hero() {
  const ru = useT().lang === 'ru'
  return (
    <>
      <h1 className="sr-only">{(ru ? VIEWS[0].ru : VIEWS[0].lines)[0]}</h1>
      {VIEWS.map((v) => <Sight key={v.id} v={v} ru={ru} />)}
    </>
  )
}
