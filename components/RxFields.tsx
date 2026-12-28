'use client'
import type { Rx } from '@/lib/const.ts'
import { useT } from './Til.tsx'

const steps = (from: number, to: number) => {
  const r: string[] = []
  for (let v = from; v <= to + 0.001; v += 0.25) r.push((v > 0 ? '+' : '') + v.toFixed(2))
  return r
}
// Ko'p uchraydigan qiymatlar (0.00) ro'yxat boshida turadi, minuslar pastga, keyin pluslar.
const order = (min: number, max: number) => ['0.00', ...steps(min, -0.25).reverse(), ...steps(0.25, max)]
const SPH = order(-15, 10)
const CYL = order(-6, 6)
const ADD = steps(0.75, 3.5)

function Pick({ name, label, list, value }: { name: string; label: string; list: string[]; value?: string }) {
  return (
    <select name={name} aria-label={label} defaultValue={value ?? ''}>
      <option value="">–</option>
      {list.map((v) => <option key={v}>{v}</option>)}
    </select>
  )
}

export function RxFields({ prefix, value = {} }: { prefix: string; value?: Rx }) {
  const t = useT()
  const row = (eye: 'od' | 'os', label: string) => (
    <tr>
      <th scope="row">{label}</th>
      <td><Pick name={`${prefix}${eye}_sph`} label={`${label}, SPH`} list={SPH} value={value[`${eye}_sph`]} /></td>
      <td><Pick name={`${prefix}${eye}_cyl`} label={`${label}, CYL`} list={CYL} value={value[`${eye}_cyl`]} /></td>
      <td><input name={`${prefix}${eye}_ax`} aria-label={`${label}, AX`} inputMode="numeric" maxLength={3} placeholder="0–180" defaultValue={value[`${eye}_ax`]} /></td>
    </tr>
  )
  return (
    <div className="rx">
      <table>
        <thead><tr><td /><th scope="col">SPH</th><th scope="col">CYL</th><th scope="col">AX</th></tr></thead>
        <tbody>{row('od', t('O‘ng'))}{row('os', t('Chap'))}</tbody>
      </table>
      <div className="rx-more">
        <label>{t('PD, ko‘zlar orasi (mm)')}<input name={`${prefix}pd`} inputMode="decimal" maxLength={5} placeholder={t('Masalan, 62')} defaultValue={value.pd} /></label>
        <label>{t('ADD, yaqin uchun')}<Pick name={`${prefix}add`} label="ADD" list={ADD} value={value.add} /></label>
      </div>
    </div>
  )
}
