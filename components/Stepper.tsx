'use client'
import { useState, useTransition } from 'react'
import { stepStock } from '@/app/admin/actions.ts'

/** Ro'yxatning o'zida qoldiqni bittaga oshirish yoki kamaytirish. */
export function Stepper({ id, stock, title }: { id: number; stock: number; title: string }) {
  const [busy, start] = useTransition()
  const [error, setError] = useState('')
  const step = (by: string) => start(async () => {
    const form = new FormData()
    form.set('id', String(id))
    form.set('by', by)
    setError((await stepStock(form)).error ?? '')
  })
  return (
    <div className="stepper" role="group" aria-label={`${title}: qoldiq`} data-empty={stock === 0 || undefined}>
      <button type="button" className="round" aria-label="Bittaga kamaytirish" disabled={busy || stock === 0} onClick={() => step('-1')}>−</button>
      <output>{stock ? `${stock} ta` : 'Tugagan'}</output>
      <button type="button" className="round" aria-label="Bittaga oshirish" disabled={busy} onClick={() => step('1')}>+</button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
