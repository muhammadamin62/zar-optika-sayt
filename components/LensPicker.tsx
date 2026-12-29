'use client'
import { SoftLink } from './SoftLink.tsx'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { cart } from '@/lib/cart.ts'
import { OWN_LENS, prepay, PREPAY } from '@/lib/const.ts'
import type { ShopLens } from '@/lib/catalog.ts'
import { Sum } from './Sum.tsx'
import { useT } from './Til.tsx'

export function LensPicker({ frame, lenses, help }: { frame: { id: number; price: number; sun: boolean }; lenses: ShopLens[]; help: React.ReactNode }) {
  const t = useT()
  const router = useRouter()
  const [lens, setLens] = useState<number | null>(frame.sun ? null : lenses[0]?.id ?? null)
  const [added, setAdded] = useState(false)
  const total = frame.price + (lenses.find((l) => l.id === lens)?.price ?? 0)
  // Quyosh ko'zoynagi tayyor holda keladi: retseptli linza faqat xohlagan odamga kerak.
  const bare = frame.sun
    ? { id: null, name: t(OWN_LENS), description: t('Ko‘zoynak tayyor, olib darhol taqasiz.'), price: 0, old_price: 0 }
    : { id: null, name: t('Linzasiz'), description: t('Faqat oprava, linzasini o‘zingiz qo‘ydirasiz.'), price: 0, old_price: 0 }
  const options = frame.sun ? [bare, ...lenses] : [...lenses, bare]
  return (
    <div className="picker">
      <fieldset>
        <legend>{t('Linzani tanlang')}</legend>
        {options.map((l) => (
          <label key={l.id ?? 'yoq'} className="option">
            <input type="radio" name="lens" checked={lens === l.id} onChange={() => { setLens(l.id); setAdded(false) }} />
            <span className="option-text"><strong>{l.name}</strong><small>{l.description}</small></span>
            <span className="price">{l.price ? `+${t.money(l.price)}` : ''}{l.old_price > l.price && <s>{t.money(l.old_price)}</s>}</span>
          </label>
        ))}
      </fieldset>
      {help}
      <div className="buybar glass">
        <div className="sum">
          <div><span>{t('Jami')}</span><Sum value={total} /></div>
          <p>{t('Oldindan to‘lov {n}%: {sum}, qo‘ng‘iroqdan keyin.', { n: PREPAY, sum: t.money(prepay(total)) })}</p>
        </div>
        <div className="actions">
          <button type="button" className="btn btn-main" onClick={() => { cart.add(frame.id, lens); router.push('/savat') }}>{t('Buyurtma berish')}</button>
          <button type="button" className="btn" onClick={() => { cart.add(frame.id, lens); setAdded(true) }}>{t('Savatga qo‘shish')}</button>
        </div>
        <p className="added" role="status">{added && <>{t('Savatga qo‘shildi.')} <SoftLink href="/savat">{t('Savatni ochish')}</SoftLink></>}</p>
      </div>
    </div>
  )
}
