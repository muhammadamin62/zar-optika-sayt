// Kameradagi yuz nuqtalaridan yuz shaklini aniqlaydi. Faqat hisob: rasm bilan ishlamaydi, hech narsa yubormaydi.

/** Yuzning bitta kadrdagi o'lchamlari, hammasi yonoqlar eniga nisbatan. */
export type Measure = { long: number; jaw: number; taper: number }
export type Pose = { x: number; y: number; width: number; yaw: number; pitch: number; roll: number; mouth: number }

/** Yuz chetidagi nuqtalar tartib bilan (MediaPipe raqamlari). */
export const EDGE = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]

/**
 * Har shaklning markazi: farqlar saytdagi beshta namuna yuzdan o'lchangan, o'rtasi esa o'rtacha odam yuziga to'g'rilangan.
 * long: bo'yi / eni, jaw: jag' / yonoq, taper: jag' / peshona.
 */
const SHAPES: Record<string, Measure> = {
  oval: { long: 1.135, jaw: 0.772, taper: 0.92 },
  dumaloq: { long: 1.057, jaw: 0.787, taper: 0.927 },
  kvadrat: { long: 1.12, jaw: 0.841, taper: 1.005 },
  yurak: { long: 1.125, jaw: 0.735, taper: 0.821 },
  uzun: { long: 1.29, jaw: 0.766, taper: 0.924 },
}
/** Odamlar orasidagi odatiy farq: shu birlikda taqqoslanadi. */
const SPREAD: Measure = { long: 0.06, jaw: 0.03, taper: 0.05 }

/** Nuqtaning ko'z tekisligidan orqadaligi, sm (o'rtacha yuz modelidan). */
const BACK = { cheek: 5.6, temple: 1.75, jaw: 3.8, middle: -1.2 }
const IRIS_CM = 1.17 // ko'z qorachig'i atrofidagi halqa hammada, bolada ham, deyarli bir xil

const PHOTO_CM = 100 // tayyor rasm qirqilgan yoki yaqinlashtirilgan bo'lishi mumkin: o'rtacha masofa olinadi

const mid = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1]

/** marks: 478 ta (x, y, z), 0..1. w, h: rasm o'lchami. focal: kamera fokusi, shu rasm pikselida; tayyor rasmda noma'lum (null). */
export function look(marks: ArrayLike<number>, w: number, h: number, focal: number | null): { m: Measure; pose: Pose } {
  const p = (i: number) => [marks[i * 3] * w, marks[i * 3 + 1] * h, marks[i * 3 + 2] * w]
  const gap = (a: number, b: number) => { const [s, e] = [p(a), p(b)]; return Math.hypot(s[0] - e[0], s[1] - e[1]) }
  const cm = (gap(469, 471) + gap(474, 476)) / 2 / IRIS_CM
  // Yaqindan olingan suratda quloq tomoni kichrayib, yuz uzun ko'rinadi. Masofani bilib, shuni qaytaramiz.
  const far = focal === null ? PHOTO_CM : Math.min(120, Math.max(33, focal / cm))
  const real = (a: number, b: number, back: number) => gap(a, b) * (1 + back / far)
  const cheek = real(234, 454, BACK.cheek), jaw = real(172, 397, BACK.jaw), temple = real(54, 284, BACK.temple)
  const [top, chin, left, right, nose] = [10, 152, 234, 454, 1].map(p)
  const [l, r] = [nose[0] - left[0], right[0] - nose[0]]
  return {
    m: { long: real(10, 152, BACK.middle) / cheek, jaw: jaw / cheek, taper: jaw / temple },
    pose: {
      x: (left[0] + right[0]) / 2 / w, y: (top[1] + chin[1]) / 2 / h, width: (right[0] - left[0]) / w,
      yaw: (l - r) / (l + r),
      pitch: (Math.atan2(top[2] - chin[2], chin[1] - top[1]) * 180) / Math.PI,
      roll: (Math.atan2(right[1] - left[1], right[0] - left[0]) * 180) / Math.PI,
      mouth: gap(13, 14) / gap(10, 152),
    },
  }
}

/** Bir nechta kadrning o'rtasi olinadi: bitta xira kadr natijani o'zgartirmaydi. */
export function faceShape(list: Measure[]): { shape: string; near: string | null } {
  const m: Measure = { long: mid(list.map((x) => x.long)), jaw: mid(list.map((x) => x.jaw)), taper: mid(list.map((x) => x.taper)) }
  const order = Object.entries(SHAPES).map(([k, s]) => [k, Math.hypot((m.long - s.long) / SPREAD.long, (m.jaw - s.jaw) / SPREAD.jaw, (m.taper - s.taper) / SPREAD.taper)] as const).sort((a, b) => a[1] - b[1])
  return { shape: order[0][0], near: order[1][1] - order[0][1] < 0.4 ? order[1][0] : null }
}
