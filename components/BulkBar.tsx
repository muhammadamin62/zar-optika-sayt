'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { bulkSave, type Result } from '@/app/admin/actions.ts'
import { GENDERS, KINDS } from '@/lib/const.ts'

const OPS: Record<string, { label: string; hint?: string; list?: Record<string, string | { label: string }> }> = {
  chegirma: { label: 'Chegirma berish' },
  narx: { label: 'Narxini qo‘yish', hint: 'so‘m, masalan 150000' },
  foiz: { label: 'Narxini foizga o‘zgartirish', hint: '10 yoki −10' },
  qoldiq: { label: 'Qoldig‘ini qo‘yish', hint: 'nechta' },
  tur: { label: 'Bo‘limini o‘zgartirish', list: KINDS },
  kim: { label: 'Kim uchunligini o‘zgartirish', list: GENDERS },
  uslub: { label: 'Uslubini o‘zgartirish' },
  vitrina: { label: 'Bosh sahifa vitrinasiga chiqarish' },
  korsat: { label: 'Saytda ko‘rsatish' },
  yashir: { label: 'Saytdan yashirish' },
}
const boxes = () => [...document.querySelectorAll<HTMLInputElement>('input[data-pick]')]

/** Ro'yxatda belgilangan opravalar bilan birdan ishlash. Hech narsa belgilanmasa, panel ko'rinmaydi. */
export function BulkBar({ styles }: { styles: Record<string, { label: string }> }) {
  const router = useRouter()
  const [ids, setIds] = useState<string[]>([])
  const [op, setOp] = useState('chegirma')
  const [state, setState] = useState<Result>({})
  const [busy, start] = useTransition()
  const read = () => setIds(boxes().filter((b) => b.checked).map((b) => b.value))
  useEffect(() => {
    const on = (e: Event) => { if ((e.target as Element).matches?.('[data-pick]')) { setState({}); read() } }
    read()
    document.addEventListener('change', on)
    return () => document.removeEventListener('change', on)
  }, [])
  const mark = (on: boolean) => { boxes().forEach((b) => (b.checked = on)); setState({}); read() }
  const { hint, list = op === 'uslub' ? styles : undefined } = OPS[op]

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    if (op === 'chegirma') return router.push(`/admin/chegirmalar?ids=${ids.join(',')}#yangi`)
    const form = new FormData(e.currentTarget)
    form.set('ids', ids.join(','))
    start(async () => {
      const r = await bulkSave(form)
      setState(r)
      if (r.ok) { boxes().forEach((b) => (b.checked = false)); setIds([]) }
    })
  }
  return (
    <>
      <p className="bulk-all"><button type="button" className="link" onClick={() => mark(ids.length === 0)}>{ids.length ? 'Belgilarni olib tashlash' : 'Hammasini belgilash'}</button>{state.ok && <span className="ok" role="status">{state.ok}</span>}</p>
      {ids.length > 0 && (
        <form className="bulk glass" onSubmit={submit}>
          <strong>{ids.length} ta belgilandi</strong>
          <select name="op" aria-label="Nima qilinsin" value={op} onChange={(e) => { setOp(e.target.value); setState({}) }}>{Object.entries(OPS).map(([k, o]) => <option key={k} value={k}>{o.label}</option>)}</select>
          {hint && <input key={op} name="value" placeholder={hint} aria-label={hint} />}
          {list && <select key={op} name="value" aria-label="Qiymati">{Object.entries(list).map(([k, v]) => <option key={k} value={k}>{typeof v === 'string' ? v : v.label}</option>)}</select>}
          <button className="btn btn-main" disabled={busy}>{busy ? 'Kuting…' : op === 'chegirma' ? 'Davom etish' : 'Bajarish'}</button>
          {state.error && <p className="error" role="alert">{state.error}</p>}
        </form>
      )}
    </>
  )
}
