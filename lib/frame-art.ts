// Oprava shakllarini chizadi: namuna tovar rasmlari, bosh sahifa va filtr belgilari uchun.
import type { Color, Shape } from './const.ts'

const SPEC: Record<Shape, { n: number; h: number }> = {
  dumaloq: { n: 2, h: 0.95 },
  oval: { n: 2.3, h: 0.66 },
  kvadrat: { n: 3.2, h: 0.8 },
  tortburchak: { n: 3.7, h: 0.6 },
  mushuk: { n: 2.8, h: 0.72 },
  aviator: { n: 2.6, h: 0.9 },
}

type P = [number, number]

/** O'ng linza nuqtalari, markazi (0,0). Tashqi tomoni o'ngda, y pastga o'sadi. */
function lens(shape: Shape, w: number): P[] {
  const { n, h } = SPEC[shape]
  const a = w / 2
  const b = (w * h) / 2
  const out: P[] = []
  const N = 180
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    let x = a * Math.sign(c) * Math.abs(c) ** (2 / n)
    let y = b * Math.sign(s) * Math.abs(s) ** (2 / n)
    const u = x / a
    const v = y / b
    if (shape === 'mushuk') {
      const k = (u + 1) / 2
      if (v < 0) {
        y -= b * 0.46 * k ** 2.4 * -v
        x += a * 0.13 * k ** 3 * -v
      } else x *= 1 - 0.13 * v
    }
    if (shape === 'aviator') {
      if (v > 0) x = x * (1 - 0.24 * v ** 1.5) + a * 0.12 * v
      else y *= 0.84
    }
    if (shape === 'kvadrat') x *= 1 - 0.07 * v
    if (shape === 'tortburchak') x *= 1 - 0.045 * v
    out.push([x, y])
  }
  return out
}

const d = (pts: P[], cx: number, cy: number, flip = 1) =>
  'M' + pts.map(([x, y]) => `${(cx + x * flip).toFixed(1)} ${(cy + y).toFixed(1)}`).join('L') + 'Z'

export type Geometry = { right: string; left: string; bridge: string; pads: string; ends: string; width: number; height: number }

/** Old ko'rinish, markazi (0,0). `w` linza eni, `gap` ko'prik eni. */
export function geometry(shape: Shape, w: number, gap: number, metal: boolean): Geometry {
  const pts = lens(shape, w)
  const cx = gap / 2 + w / 2
  const h = w * SPEC[shape].h
  const inner = Math.min(...pts.map((p) => p[0])) + cx
  const outer = Math.max(...pts.map((p) => p[0])) + cx
  const by = shape === 'aviator' ? -h * 0.24 : -h * 0.17
  const bx = inner + w * 0.012
  const lift = metal ? h * 0.13 : h * 0.1
  let bridge = `M${-bx} ${by}C${-bx * 0.5} ${by - lift} ${bx * 0.5} ${by - lift} ${bx} ${by}`
  if (shape === 'aviator') bridge += `M${-bx - w * 0.14} ${-h * 0.4}L${bx + w * 0.14} ${-h * 0.4}`
  const top = shape === 'mushuk' ? -h * 0.42 : -h * 0.25
  const ox = shape === 'mushuk' ? outer - w * 0.02 : outer - w * 0.012
  const e = (s: number) => `M${s * ox} ${top}q${s * w * 0.03} ${-h * 0.01} ${s * w * 0.06} ${h * 0.03}`
  const pad = (s: number) =>
    `M${s * (inner + 2)} ${h * 0.02}q${-s * w * 0.045} ${h * 0.03} ${-s * w * 0.05} ${h * 0.13}`
  return {
    right: d(pts, cx, 0),
    left: d(pts, -cx, 0, -1),
    bridge,
    pads: metal ? pad(1) + pad(-1) : '',
    ends: e(1) + e(-1),
    width: 2 * (outer + w * 0.1),
    height: h,
  }
}

const PAINT: Record<Color, { base: string; light: string; dark: string }> = {
  qora: { base: '#1f2325', light: '#5b6468', dark: '#0b0d0e' },
  havana: { base: '#8f5423', light: '#d79a55', dark: '#3a1d0c' },
  jigarrang: { base: '#5d3a27', light: '#9c7156', dark: '#2f1b11' },
  tilla: { base: '#c59d4b', light: '#f3dda3', dark: '#80601f' },
  kumush: { base: '#a2abb1', light: '#eef2f4', dark: '#616a70' },
  kulrang: { base: '#737a80', light: '#a2a8ad', dark: '#4b5156' },
  shaffof: { base: '#cfd9da', light: '#ffffff', dark: '#93a2a4' },
  kok: { base: '#28477a', light: '#6d8fc6', dark: '#142645' },
  yashil: { base: '#2f5a45', light: '#76a58c', dark: '#163024' },
  qizil: { base: '#9c2f36', light: '#d9777c', dark: '#54141a' },
  pushti: { base: '#d495a0', light: '#f7d5da', dark: '#a05f6b' },
}

const BG = '#ffffff'

function defs(color: Color) {
  const p = PAINT[color]
  const blots = [
    [12, 14, 11, 7], [44, 8, 9, 6], [70, 22, 12, 8], [30, 36, 13, 8], [58, 48, 10, 7], [8, 56, 10, 8], [36, 68, 12, 7], [72, 72, 9, 7],
  ].map(([x, y, rx, ry], i) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${i % 3 ? p.dark : p.light}" opacity="${i % 3 ? 0.85 : 0.6}" transform="rotate(${i * 37} ${x} ${y})"/>`)
  return `<defs>
<linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.light}"/><stop offset=".35" stop-color="${p.base}"/><stop offset="1" stop-color="${p.dark}"/></linearGradient>
<pattern id="h" width="80" height="80" patternUnits="userSpaceOnUse"><rect width="80" height="80" fill="${p.base}"/>${blots.join('')}</pattern>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".5" stop-color="#dbe8e6" stop-opacity=".5"/><stop offset="1" stop-color="#b9cdca" stop-opacity=".55"/></linearGradient>
<filter id="s" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="16"/></filter></defs>`
}

type Opt = { shape: Shape; color: Color; lensWidth: number; bridge: number; metal: boolean }

export function frontSvg({ shape, color, lensWidth, bridge, metal }: Opt) {
  const k = 8.6
  const gm = geometry(shape, lensWidth * k, bridge * k, metal)
  const t = metal ? 11 : 27
  const paint = color === 'havana' ? 'url(#h)' : PAINT[color].base
  const p = PAINT[color]
  const rim = `${gm.left}${gm.right}`
  const st = `fill="none" stroke-linecap="round" stroke-linejoin="round"`
  const op = color === 'shaffof' ? 0.82 : 1
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 1050" width="1400" height="1050">${defs(color)}
<rect width="1400" height="1050" fill="${BG}"/>
<ellipse cx="700" cy="${525 + gm.height / 2 + 62}" rx="${gm.width * 0.43}" ry="13" fill="#23332d" opacity=".24" filter="url(#s)"/>
<g transform="translate(700 525)">
<path d="${rim}" fill="url(#g)"/>
<path d="${gm.pads}" ${st} stroke="${p.dark}" stroke-width="7" opacity=".55"/>
<g opacity="${op}">
<path d="${gm.ends}" ${st} stroke="${p.dark}" stroke-width="${t * 1.05}"/>
<path d="${gm.bridge}" ${st} stroke="${paint}" stroke-width="${metal ? t : t * 1.15}"/>
<path d="${rim}" ${st} stroke="${p.dark}" stroke-width="${t + 3}"/>
<path d="${rim}" ${st} stroke="${paint}" stroke-width="${t}"/>
</g>
<g transform="translate(0 ${-t * 0.22})" opacity="${metal ? 0.75 : 0.34}"><path d="${rim}${gm.bridge}" ${st} stroke="${p.light}" stroke-width="${t * 0.2}"/></g>
</g></svg>`
}

export function sideSvg({ shape, color, lensWidth, metal }: Opt) {
  const p = PAINT[color]
  const paint = color === 'havana' ? 'url(#h)' : p.base
  const h = lensWidth * 8.6 * SPEC[shape].h
  const t = metal ? 12 : 34
  const top = 525 - h * 0.25
  const st = `fill="none" stroke-linecap="round" stroke-linejoin="round"`
  const arm = `M236 ${top}L940 ${top + 10}C1060 ${top + 14} 1130 ${top + 60} 1180 ${top + 190}`
  const op = color === 'shaffof' ? 0.82 : 1
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 1050" width="1400" height="1050">${defs(color)}
<rect width="1400" height="1050" fill="${BG}"/>
<ellipse cx="690" cy="${525 + h / 2 + 62}" rx="470" ry="13" fill="#23332d" opacity=".2" filter="url(#s)"/>
<path d="M214 ${525 - h / 2}Q262 525 226 ${525 + h / 2}Q196 525 214 ${525 - h / 2}Z" fill="url(#g)" stroke="${p.dark}" stroke-width="3"/>
<g opacity="${op}">
<path d="M214 ${525 - h / 2}Q250 525 226 ${525 + h / 2}" ${st} stroke="${paint}" stroke-width="${metal ? 12 : 26}"/>
<path d="${arm}" ${st} stroke="${p.dark}" stroke-width="${t + 3}"/>
<path d="${arm}" ${st} stroke="${paint}" stroke-width="${t}"/>
${metal ? `<path d="M1010 ${top + 26}C1080 ${top + 44} 1140 ${top + 90} 1180 ${top + 190}" ${st} stroke="#24282a" stroke-width="26"/>` : ''}
<path d="M250 ${top - t * 0.24}L930 ${top + 10 - t * 0.24}" ${st} stroke="${p.light}" stroke-width="${t * 0.16}" opacity=".5"/>
</g>
<circle cx="276" cy="${top}" r="${metal ? 6 : 8}" fill="#d9dee0" stroke="${p.dark}" stroke-width="2"/>
</svg>`
}
