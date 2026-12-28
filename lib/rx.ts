import type { Rx } from './const.ts'

/** Formadagi retseptni tekshiradi. Xato bo'lsa error, bo'sh bo'lsa empty. */
export function readRx(form: FormData, prefix: string): { rx: Rx; empty: boolean; error: string; field: string } {
  const rx: Rx = {}
  const bad = (error: string, field: string) => ({ rx, empty: false, error, field: prefix + field })
  const get = (k: string) => String(form.get(prefix + k) ?? '').trim().replace(',', '.')
  for (const eye of ['od', 'os'] as const) {
    for (const [part, max] of [['sph', 15], ['cyl', 6]] as const) {
      const v = get(`${eye}_${part}`)
      if (!v) continue
      if (!/^[+-]?\d{1,2}\.\d{2}$/.test(v) || Math.abs(Number(v)) > max) return bad('Retseptdagi SPH yoki CYL noto‘g‘ri.', `${eye}_${part}`)
      rx[`${eye}_${part}`] = v
    }
    const ax = get(`${eye}_ax`)
    if (ax) {
      if (!/^\d{1,3}$/.test(ax) || Number(ax) > 180) return bad('AX 0 dan 180 gacha bo‘ladi.', `${eye}_ax`)
      rx[`${eye}_ax`] = ax
    }
    if (Number(rx[`${eye}_cyl`] ?? 0) !== 0 && !rx[`${eye}_ax`])
      return bad(`${eye === 'od' ? 'O‘ng' : 'Chap'} ko‘zda CYL bor, unga AX ham kerak.`, `${eye}_ax`)
  }
  const pd = get('pd')
  if (pd) {
    if (!/^\d{2}(\.\d)?$/.test(pd) || Number(pd) < 40 || Number(pd) > 80) return bad('PD odatda 40 dan 80 mm gacha bo‘ladi.', 'pd')
    rx.pd = pd
  }
  const add = get('add')
  if (add) {
    if (!/^\+?\d\.\d{2}$/.test(add) || Number(add) > 4) return bad('ADD noto‘g‘ri.', 'add')
    rx.add = add
  }
  return { rx, empty: !Object.keys(rx).some((k) => k.startsWith('o')), error: '', field: '' }
}
