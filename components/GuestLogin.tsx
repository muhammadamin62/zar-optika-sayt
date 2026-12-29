'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { guestCode, guestLeave, guestPhone, guestRestart, type FormResult } from '@/app/(shop)/actions.ts'
import { phoneView } from '@/lib/const.ts'
import { useT } from './Til.tsx'

/** Raqam bilan kirish: avval telefon, keyin Telegramga kelgan kod. Bir marta kirilgach, shu qurilma eslab qoladi. */
export function GuestLogin({ wait }: { wait: { phone: string; link: string } | null }) {
  const t = useT()
  const router = useRouter()
  const [state, setState] = useState<FormResult>({})
  const [busy, start] = useTransition()
  const send = (action: (f: FormData) => Promise<FormResult>) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const form = new FormData(e.currentTarget)
    setState({})
    start(async () => {
      const r = await action(form).catch((): FormResult => ({ error: t('Internet aloqasi uzildi. Qayta urinib ko‘ring.') }))
      setState(r)
      if (!r.error) router.refresh()
    })
  }
  const bad = state.error ? { 'aria-invalid': true, 'aria-describedby': 'kirish-xato' } : {}
  const error = state.error && <p className="error" id="kirish-xato" role="alert">{state.error}</p>
  if (!wait)
    return (
      <section className="glass box">
        <h2>{t('Raqamingiz bilan kiring')}</h2>
        <form key="raqam" className="stack" onSubmit={send(guestPhone)} noValidate>
          <label className="field"><span>{t('Telefon raqamingiz')}</span><input name="phone" type="tel" autoComplete="tel" maxLength={30} placeholder="90 123 45 67" {...bad} /></label>
          {error}
          <button className="btn btn-main" disabled={busy}>{t(busy ? 'Kuting…' : 'Kirish')}</button>
        </form>
        <p className="fine">{t('Shu raqamga berilgan hamma buyurtma, holati va to‘lovi chiqadi.')}</p>
      </section>
    )
  return (
    <section className="glass box">
      <h2>{t('Kodni yozing')}</h2>
      <p>{phoneView(wait.phone)}</p>
      <form key="kod" className="stack" onSubmit={send(guestCode)} noValidate>
        {wait.link
          ? <p className="fine">{t('Kod botimizdan Telegramga keladi. Birinchi marta kirayotgan bo‘lsangiz, tugmani bosib, botda raqamingizni yuboring.')}</p>
          : <p className="fine">{t('Kodni do‘kondan qo‘ng‘iroq orqali olasiz.')}</p>}
        {wait.link && <a className="btn" target="_blank" rel="noreferrer" href={wait.link}>{t('Kodni Telegramda olish')}</a>}
        <label className="field"><span>{t('Kod')}</span><input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} {...bad} /></label>
        {error}
        <button className="btn btn-main" disabled={busy}>{t(busy ? 'Kuting…' : 'Kirish')}</button>
      </form>
      {wait.link && <p className="fine">{t('Telegramingiz bo‘lmasa, do‘konga qo‘ng‘iroq qiling, kodni aytamiz.')}</p>}
      <button type="button" className="link" disabled={busy} onClick={() => start(async () => { await guestRestart(); setState({}); router.refresh() })}>{t('Boshqa raqam yozish')}</button>
    </section>
  )
}

export function GuestLeave() {
  const t = useT()
  const router = useRouter()
  const [busy, start] = useTransition()
  return <button type="button" className="link" disabled={busy} onClick={() => start(async () => { await guestLeave(); router.refresh() })}>{t('Chiqish')}</button>
}
