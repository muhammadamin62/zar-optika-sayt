'use client'
import { SoftLink } from './SoftLink.tsx'
import { ViewTransition } from 'react'
import { COLORS, SHAPES } from '@/lib/const.ts'
import type { CardData } from '@/lib/frame.ts'
import { Heart } from './Heart.tsx'
import { ShapeIcon } from './ShapeIcon.tsx'
import { useT } from './Til.tsx'

/** Katalog kartochkasi: oprava oq shisha ustida turadi. */
export function FrameCard({ f, eager }: { f: CardData; eager?: boolean }) {
  const t = useT()
  return (
    <article className="card glass" data-sheen>
      <SoftLink href={`/oprava/${f.slug}`}>
        <ViewTransition name={`oprava-${f.id}`} share="morph" default="none">
          <div className="tile">
            {f.image ? <img src={`/rasm/${f.image}-s.webp`} alt="" width="700" height="525" loading={eager ? 'eager' : 'lazy'} /> : <ShapeIcon shape={f.shape} />}
          </div>
        </ViewTransition>
        <div className="card-text">
          <h3>{f.title}</h3>
          <p>{t(f.kind === 'quyosh' ? 'Quyosh ko‘zoynagi' : SHAPES[f.shape])}, {f.colors.length > 1 ? t('{n} xil rangda', { n: f.colors.length }) : t(COLORS[f.color].label).toLowerCase()}</p>
          <p className="price">{t.money(f.price)}{f.off > 0 && <> <s>{t.money(f.oldPrice)}</s></>}</p>
          <span className="dots" aria-hidden="true">{f.colors.slice(0, 5).map((c) => <i key={c} style={{ background: COLORS[c].hex }} />)}</span>
        </div>
      </SoftLink>
      {f.stock === 0 ? <span className="badge">{t('Hozir yo‘q')}</span> : f.off > 0 ? <span className="badge badge-sale">−{f.off}%</span> : f.fresh ? <span className="badge badge-new">{t('Yangi')}</span> : null}
      <Heart id={f.id} title={f.title} />
    </article>
  )
}
