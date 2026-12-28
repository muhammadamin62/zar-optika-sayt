'use client'
import { SIZES, sizeOf, type Shape } from '@/lib/const.ts'
import { geometry } from '@/lib/frame-art.ts'
import { useT } from './Til.tsx'

type Props = { shape: Shape; lens: number; bridge: number; temple: number }

/** Opravaning millimetrdagi o'lchamini shaklining ustida ko'rsatadi. */
export function SizeGuide({ shape, lens, bridge, temple }: Props) {
  const t = useT()
  const g = geometry(shape, lens, bridge, false)
  const y = g.height / 2 + 9
  const size = sizeOf(lens)
  const mark = (from: number, to: number, label: string) => (
    <g>
      <path d={`M${from + 1} ${y}H${to - 1}M${from + 1} ${y - 2}v4M${to - 1} ${y - 2}v4`} className="size-line" />
      <text x={(from + to) / 2} y={y + 9} textAnchor="middle">{label}</text>
    </g>
  )
  return (
    <section className="size glass">
      <div>
        <h2>{t('O‘lchami')} {lens}-{bridge}-{temple}</h2>
        {size && <p>{t('{olcham} oprava', { olcham: t(SIZES[size].label) })}, {t(SIZES[size].hint)}.</p>}
        <p>{t('Hozirgi ko‘zoynagingiz oyoqchasining ichida ham shunday uchta raqam bor. Raqamlar yaqin bo‘lsa, bu oprava ham sizga to‘g‘ri keladi.')}</p>
      </div>
      <figure>
        <svg viewBox={`${-g.width / 2 - 2} ${-g.height / 2 - 5} ${g.width + 4} ${g.height + 28}`} role="img" aria-label={t('Linza eni {a} mm, ko‘prik {b} mm', { a: lens, b: bridge })}>
          <path d={g.left + g.right + g.bridge + g.ends} className="size-frame" />
          {mark(-bridge / 2 - lens, -bridge / 2, `${lens} ${t('mm')}`)}{mark(-bridge / 2, bridge / 2, String(bridge))}{mark(bridge / 2, bridge / 2 + lens, `${lens} ${t('mm')}`)}
        </svg>
        <figcaption>{t('Oyoqcha uzunligi {n} mm', { n: temple })}</figcaption>
      </figure>
    </section>
  )
}
