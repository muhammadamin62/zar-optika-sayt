// Uslublar ro'yxati bazada turadi: egasi admin paneldan qo'shadi, nomini o'zgartiradi va o'chiradi.
import { cut, slugify } from './const.ts'
import { all, one, run, tx } from './db.ts'
import { Stop } from './orders.ts'
import { snapshot } from './backup.ts'

export type StyleRow = { key: string; label: string; label_ru: string; hint: string; hint_ru: string }
export type StyleMap = Record<string, StyleRow>

export const styles = (): StyleMap =>
  Object.fromEntries(all<StyleRow>('SELECT key, label, label_ru, hint, hint_ru FROM styles ORDER BY sort, rowid').map((s) => [s.key, s]))
export const styleUse = () =>
  Object.fromEntries(all<{ style: string; n: number }>(`SELECT style, COUNT(*) AS n FROM frames WHERE style <> '' GROUP BY style`).map((r) => [r.style, r.n]))

export function saveStyle(key: string, v: Omit<StyleRow, 'key'>): string {
  if (v.label.length < 2) throw new Stop('Uslub nomini yozing.')
  const list = Object.values(styles())
  if (list.some((s) => s.key !== key && s.label.toLowerCase() === v.label.toLowerCase())) throw new Stop('Bunday uslub bor.')
  if (key) {
    if (!run('UPDATE styles SET label = ?, label_ru = ?, hint = ?, hint_ru = ? WHERE key = ?', v.label, v.label_ru, v.hint, v.hint_ru, key).changes) throw new Stop('Uslub topilmadi.')
    return 'Saqlandi.'
  }
  if (list.length >= 30) throw new Stop('30 tagacha uslub qo‘shish mumkin.')
  // Kalit saytning manzilida va Telegram tugmasida turadi, shuning uchun qisqa. Nom keyin o'zgarsa ham, kalit o'zgarmaydi.
  const base = cut(slugify(v.label), 20)
  let fresh = base
  for (let i = 2; list.some((s) => s.key === fresh); i++) fresh = `${base}-${i}`
  run('INSERT INTO styles(key, label, label_ru, hint, hint_ru, sort) VALUES(?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM styles))', fresh, v.label, v.label_ru, v.hint, v.hint_ru)
  return `“${v.label}” qo‘shildi. Endi uni opravaga tanlasangiz, saytda chiqadi.`
}

export function dropStyle(key: string): string {
  if (Object.keys(styles()).length < 2) throw new Stop('Kamida bitta uslub qolsin.')
  if (one(`SELECT 1 AS x FROM sales WHERE target = 'uslub' AND target_value = ?`, key)) throw new Stop('Bu uslubga chegirma qo‘yilgan. Avval o‘sha chegirmani o‘chiring.')
  snapshot() // adashib o'chirilsa, qaytarib bo'ladi
  return tx(() => {
    if (!run('DELETE FROM styles WHERE key = ?', key).changes) throw new Stop('Uslub topilmadi.')
    run(`UPDATE frames SET style = '' WHERE style = ?`, key)
    return 'Uslub o‘chirildi.'
  })
}
