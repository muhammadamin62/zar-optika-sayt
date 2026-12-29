'use client'
import { SoftLink } from './SoftLink.tsx'
import { useState } from 'react'
import { COLORS, SHAPES } from '@/lib/const.ts'
import type { CardData } from '@/lib/frame.ts'
import { useT } from './Til.tsx'

/** Bosh sahifadagi vitrina: eng yangi model, rangi shu yerning o'zida almashadi. */
export function Showcase({ frames }: { frames: CardData[] }) {
  const t = useT()
  const [at, setAt] = useState(0)
  const f = frames[at] ?? frames[0]
  // Egasi har xil modellarni tanlagan bo'lsa, tugmada rang emas, model nomi turadi.
  const same = f.colors.length >= frames.length && frames.every((x) => x.colors.join() === f.colors.join())
  return (
    <section className="show wrap" aria-label={t('Yangi model')}>
      <div className="show-glass glass">
        <SoftLink href={`/oprava/${f.slug}`} className="show-stage" aria-label={t('{nom} sahifasini ochish', { nom: f.title })}>
          {frames.map((x, i) => <img key={x.id} src={`/rasm/${x.image}.webp`} alt="" width="1400" height="1050" data-on={i === at || undefined} />)}
        </SoftLink>
        <div className="show-text">
          <h2>{f.title}</h2>
          <p>{t(SHAPES[f.shape])}, {t(COLORS[f.color].label).toLowerCase()}</p>
          <p key={f.price} className="price">{t.money(f.price)}{f.off > 0 && <> <s>{t.money(f.oldPrice)}</s></>}</p>
          {frames.length > 1 && (
            <div className="swatches" role="group" aria-label={t('Rangi')}>
              {frames.map((x, i) => (
                <button key={x.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
                  <i style={{ background: COLORS[x.color].hex }} />{same ? t(COLORS[x.color].label) : x.title}
                </button>
              ))}
            </div>
          )}
          <SoftLink href={`/oprava/${f.slug}`} className="btn btn-main">{t(f.kind === 'quyosh' ? 'Batafsil ko‘rish' : 'Linza tanlash')}</SoftLink>
        </div>
      </div>
    </section>
  )
}
