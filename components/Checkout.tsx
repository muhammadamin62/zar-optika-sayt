'use client'
import { SoftLink } from './SoftLink.tsx'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { createOrder } from '@/app/(shop)/actions.ts'
import { cart, useCart } from '@/lib/cart.ts'
import { OWN_LENS, prepay, PREPAY, RX_MODES, type RxMode } from '@/lib/const.ts'
import type { ShopLens } from '@/lib/catalog.ts'
import { uid, useReady } from '@/lib/store.ts'
import { CallMe } from './CallMe.tsx'
import { RxFields } from './RxFields.tsx'
import { useT } from './Til.tsx'

type F = { id: number; slug: string; name: string; price: number; image: string | null; sun: boolean }

export function Checkout({ frames, lenses, deliveryInfo }: { frames: F[]; lenses: ShopLens[]; deliveryInfo: string }) {
  const t = useT()
  const router = useRouter()
  const ready = useReady()
  const saved = useCart()
  const [modes, setModes] = useState<Record<string, RxMode>>({})
  const [delivery, setDelivery] = useState('olib')
  const [error, setError] = useState<{ text: string; field?: string } | null>(null)
  const [busy, start] = useTransition()
  const [done, setDone] = useState(false)
  const [taken, setTaken] = useState(false)
  const requestId = useRef('')

  const items = saved.flatMap((i) => {
    const frame = frames.find((f) => f.id === i.frameId)
    if (!frame) return []
    const lens = i.lensId === null ? null : (lenses.find((l) => l.id === i.lensId) ?? null)
    return [{ ...i, frame, lens }]
  })
  const lost = saved.length - items.length
  // Savatdagilarning hammasi sotuvdan olingan bo'lsa, tozalaymiz: menyudagi son bilan sahifa bir xil bo'lsin.
  const allGone = ready && lost > 0 && !items.length
  useEffect(() => {
    if (!allGone) return
    setTaken(true)
    cart.clear()
  }, [allGone])
  const total = items.reduce((s, i) => s + i.frame.price + (i.lens?.price ?? 0), 0)

  if (!ready || done) return <p className="empty">{t(done ? 'Buyurtma qabul qilindi, sahifa ochilmoqda…' : 'Savat ochilmoqda…')}</p>
  if (!items.length)
    return (
      <div className="empty glass">
        <p>{t(taken || allGone ? 'Savatdagi oprava sotuvdan olingan. Boshqasini tanlang.' : 'Savat bo‘sh. Avval oprava tanlang.')}</p>
        <SoftLink href="/#katalog" className="btn btn-main">{t('Opravalarni ko‘rish')}</SoftLink>
      </div>
    )

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const el = e.currentTarget
    const form = new FormData(el)
    requestId.current ||= uid()
    form.set('request_id', requestId.current)
    form.set('items', JSON.stringify(items.map((i) => ({ frameId: i.frame.id, lensId: i.lens?.id ?? null }))))
    form.set('total', String(total))
    setError(null)
    start(async () => {
      try {
        const r = await createOrder(form)
        if (r.ok) {
          setDone(true)
          cart.clear()
          router.push(`/buyurtma/${r.token}`)
          return
        }
        setError({ text: r.error, field: r.field })
        const bad = r.field ? el.querySelector<HTMLElement>(`[name="${r.field}"]`) : null
        bad?.focus()
        bad?.scrollIntoView({ block: 'center' })
      } catch {
        setError({ text: t('Internet aloqasi uzildi. Buyurtma bir marta saqlanadi, tugmani qayta bossangiz bo‘ladi.') })
      }
    })
  }
  const invalid = (f: string) => (error?.field === f ? { 'aria-invalid': true, 'aria-describedby': 'xato' } : {})

  return (
    <form className="checkout" onSubmit={submit} onInput={() => error && setError(null)} noValidate>
      <div className="checkout-main">
        {lost > 0 && (
          <p className="note">
            {t('Savatdagi {n} ta oprava sotuvdan olingan.', { n: lost })}{' '}
            <button type="button" className="link" onClick={() => cart.keep(new Set(frames.map((f) => f.id)))}>{t('Olib tashlash')}</button>
          </p>
        )}
        <ul className="lines">
          {items.map((i, n) => {
            const mode = modes[i.key]
            return (
              <li key={i.key} className="line glass">
                <SoftLink href={`/oprava/${i.frame.slug}`} className="tile">
                  {i.frame.image && <img src={`/rasm/${i.frame.image}-s.webp`} alt="" width="160" height="120" />}
                </SoftLink>
                <div className="line-main">
                  <div className="line-head">
                    <h2>{i.frame.name}</h2>
                    <span className="price">{t.money(i.frame.price + (i.lens?.price ?? 0))}</span>
                  </div>
                  <label className="field">
                    <span>{t('Linza')}</span>
                    <select value={i.lens?.id ?? ''} onChange={(e) => cart.setLens(i.key, e.target.value ? Number(e.target.value) : null)}>
                      {lenses.map((l) => <option key={l.id} value={l.id}>{l.name} (+{t.money(l.price)})</option>)}
                      <option value="">{t(i.frame.sun ? OWN_LENS : 'Linzasiz, faqat oprava')}</option>
                    </select>
                  </label>
                  {i.lens?.needs_rx ? (
                    <fieldset className="rx-choice">
                      <legend>{t('Retsept')}</legend>
                      {(Object.keys(RX_MODES) as RxMode[]).map((m) => (
                        <label key={m} className="radio">
                          <input type="radio" name={`rx${n}_mode`} value={m} checked={mode === m} onChange={() => setModes({ ...modes, [i.key]: m })} {...invalid(`rx${n}_mode`)} />
                          {t(RX_MODES[m])}
                        </label>
                      ))}
                      {mode === 'yozma' && <RxFields prefix={`rx${n}_`} />}
                      {mode === 'rasm' && (
                        <label className="field">
                          <span>{t('Retsept rasmi, 15 MB gacha')}</span>
                          <input type="file" name={`rx${n}_photo`} accept="image/jpeg,image/png,image/webp" {...invalid(`rx${n}_photo`)} />
                        </label>
                      )}
                    </fieldset>
                  ) : null}
                  <button type="button" className="link" onClick={() => cart.remove(i.key)}>{t('Savatdan olib tashlash')}</button>
                </div>
              </li>
            )
          })}
        </ul>

        <section className="contact glass">
          <h2>{t('Siz bilan bog‘lanish')}</h2>
          <div className="two">
            <label className="field"><span>{t('Ismingiz')}</span><input name="name" autoComplete="name" maxLength={80} {...invalid('name')} /></label>
            <label className="field"><span>{t('Telefon raqamingiz')}</span><input name="phone" type="tel" autoComplete="tel" placeholder="90 123 45 67" maxLength={30} {...invalid('phone')} /></label>
          </div>
          <fieldset className="rx-choice">
            <legend>{t('Qanday olasiz')}</legend>
            <label className="radio"><input type="radio" name="delivery" value="olib" checked={delivery === 'olib'} onChange={() => setDelivery('olib')} />{t('O‘zim olib ketaman')}</label>
            <label className="radio"><input type="radio" name="delivery" value="yetkazish" checked={delivery === 'yetkazish'} onChange={() => setDelivery('yetkazish')} />{t('Yetkazib bering')}</label>
          </fieldset>
          {delivery === 'yetkazish' && (
            <label className="field"><span>{t('Manzil')}</span><input name="address" autoComplete="street-address" maxLength={300} {...invalid('address')} /><small>{deliveryInfo}</small></label>
          )}
          <label className="field"><span>{t('Izoh, shart emas')}</span><textarea name="comment" rows={3} maxLength={500} /></label>
          <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
        </section>
      </div>

      <aside className="summary glass">
        <div className="sum">
          <div><span>{t('Jami')}</span><strong>{t.money(total)}</strong></div>
          <p>{t('Hozir to‘lamaysiz. Qo‘ng‘iroq qilib tasdiqlaganimizdan keyin {n} foizi oldindan to‘lanadi: {sum}.', { n: PREPAY, sum: t.money(prepay(total)) })}</p>
        </div>
        {error && <p className="error" id="xato" role="alert">{error.text}</p>}
        <button className="btn btn-main" disabled={busy}>{t(busy ? 'Yuborilmoqda…' : 'Buyurtma berish')}</button>
        <p className="fine"><SoftLink href="/shartlar">{t('To‘lov va qaytarish shartlari')}</SoftLink></p>
        <CallMe topic="Savatdagi buyurtma bo‘yicha savol" label="Savolim bor, qo‘ng‘iroq qiling" className="link" />
      </aside>
    </form>
  )
}
