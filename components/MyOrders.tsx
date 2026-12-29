'use client'
import { SoftLink } from './SoftLink.tsx'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { findOrder, orderStates, type FormResult, type OrderState } from '@/app/(shop)/actions.ts'
import { rememberOrder, useMyOrders, type MyOrder } from '@/lib/saved.ts'
import { useT } from './Til.tsx'

/** Buyurtma sahifasi ochilganda uni shu telefonda eslab qoladi. */
export function RememberOrder(o: MyOrder) {
  const { no, token, at } = o
  useEffect(() => rememberOrder({ no, token, at }), [no, token, at])
  return null
}

/** `known`: raqam bilan kirilganda tepada chiqqan buyurtmalar, ular bu yerda takrorlanmaydi. */
export function MyOrders({ known }: { known: string[] }) {
  const t = useT()
  const router = useRouter()
  const list = useMyOrders().filter((o) => !known.includes(o.token))
  const [state, setState] = useState<FormResult>({})
  const [busy, start] = useTransition()
  const [states, setStates] = useState<Record<string, OrderState>>({})
  const tokens = list.map((o) => o.token).join()
  // Holat va to'lov o'zi yangilanadi. Sahifa ochiq, lekin ko'rinmayotgan bo'lsa, so'ralmaydi.
  useEffect(() => {
    if (!tokens) return
    let live = true
    const load = () => {
      if (document.hidden) return
      orderStates(tokens.split(',')).then((r) => { if (live && r.length) setStates(Object.fromEntries(r.map((s) => [s.token, s]))) }).catch(() => {})
    }
    load()
    const id = setInterval(load, 15_000)
    document.addEventListener('visibilitychange', load)
    return () => { live = false; clearInterval(id); document.removeEventListener('visibilitychange', load) }
  }, [tokens, t.lang])
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const el = e.currentTarget
    const form = new FormData(el)
    start(async () => {
      const r = await findOrder(form).catch(() => ({ error: t('Internet aloqasi uzildi. Qayta urinib ko‘ring.') }) as Awaited<ReturnType<typeof findOrder>>)
      if (r.token) return router.push(`/buyurtma/${r.token}`)
      setState(r)
      if (r.field) el.querySelector<HTMLElement>(`[name="${r.field}"]`)?.focus()
    })
  }
  const invalid = (f: string) => (state.field === f ? { 'aria-invalid': true, 'aria-describedby': 'topish-xato' } : {})
  return (
    <>
      {list.length > 0 && (
        <section className="glass box">
          <h2>{t('Shu telefondan berilgan')}</h2>
          <ul>
            {list.map((o) => {
              const s = states[o.token]
              return (
                <li key={o.token}>
                  <SoftLink href={`/buyurtma/${o.token}`}>
                    <strong>№ {o.no}<small>{t.date(o.at)}</small></strong>
                    {s && <span className="order-state"><b data-ready={s.ready || undefined}>{s.status}</b>{s.pay && <i data-pay={s.payKey}>{s.pay}</i>}</span>}
                  </SoftLink>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <section className="glass box">
        <h2>{t('Raqami bo‘yicha topish')}</h2>
        <form className="stack" onSubmit={submit} noValidate>
          <label className="field"><span>{t('Buyurtma raqami')}</span><input name="no" inputMode="numeric" maxLength={12} placeholder="1001" {...invalid('no')} /></label>
          <label className="field"><span>{t('Buyurtmada yozgan telefoningiz')}</span><input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="90 123 45 67" {...invalid('phone')} /></label>
          {state.error && <p className="error" id="topish-xato" role="alert">{state.error}</p>}
          <button className="btn btn-main" disabled={busy}>{t(busy ? 'Qidirilmoqda…' : 'Buyurtmani topish')}</button>
        </form>
      </section>
    </>
  )
}
