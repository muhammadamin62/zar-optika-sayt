'use client'
import { useState, useTransition } from 'react'
import { requestCall, type FormResult } from '@/app/(shop)/actions.ts'
import { Dialog } from './Dialog.tsx'
import { Icon } from './Icon.tsx'
import { useT } from './Til.tsx'

/** topic: egasiga boradigan mavzu (o'zbekcha), shown: xaridorga uning tilida ko'rinadigani. */
export function CallMe({ topic = '', shown = '', label = 'Menga qo‘ng‘iroq qiling', className = 'btn' }: { topic?: string; shown?: string; label?: string; className?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<FormResult>({})
  const [busy, start] = useTransition()

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const el = e.currentTarget
    const form = new FormData(el)
    start(async () => {
      const r = await requestCall(form).catch((): FormResult => ({ error: t('Internet aloqasi uzildi. Qayta urinib ko‘ring.') }))
      setState(r)
      if (r.field) el.querySelector<HTMLElement>(`[name="${r.field}"]`)?.focus()
    })
  }
  const invalid = (f: string) => (state.field === f ? { 'aria-invalid': true, 'aria-describedby': 'chaqiruv-xato' } : {})

  return (
    <>
      <button type="button" className={className} onClick={() => { setState({}); setOpen(true) }}><Icon name="phone" size={20} />{t(label)}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('O‘zimiz qo‘ng‘iroq qilamiz')}>
        {state.ok ? (
          <div className="stack" role="status">
            <p>{state.ok}</p>
            <button type="button" className="btn" onClick={() => setOpen(false)}>{t('Yopish')}</button>
          </div>
        ) : (
          <form className="stack" onSubmit={submit} noValidate>
            <p>{topic ? <>{t('Mavzu')}: <strong>{shown || t(topic)}</strong>. </> : ''}{t('Raqamingizni qoldiring, oprava va linza tanlashda yordam beramiz.')}</p>
            <input type="hidden" name="topic" value={topic} />
            <label className="field"><span>{t('Ismingiz')}</span><input name="name" autoComplete="name" maxLength={80} {...invalid('name')} /></label>
            <label className="field"><span>{t('Telefon raqamingiz')}</span><input name="phone" type="tel" autoComplete="tel" placeholder="90 123 45 67" maxLength={30} {...invalid('phone')} /></label>
            <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
            {state.error && <p className="error" id="chaqiruv-xato" role="alert">{state.error}</p>}
            <button className="btn btn-main" disabled={busy}>{t(busy ? 'Yuborilmoqda…' : 'Qo‘ng‘iroqni kutaman')}</button>
          </form>
        )}
      </Dialog>
    </>
  )
}
