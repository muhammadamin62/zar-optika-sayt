import { SoftLink } from './SoftLink.tsx'
import { getT } from '@/lib/til-server.ts'
import type { StyleRow } from '@/lib/styles.ts'
import { Glider } from './Glider.tsx'

type Props = { value?: string; styles: (StyleRow & { count: number; image: string | null })[]; href: (style: string) => string }
/** Yuzdan keyingi qadam: uslub. Har birida shu uslubdagi haqiqiy oprava turadi. */
export async function StyleStrip({ value, styles, href }: Props) {
  if (styles.length < 2) return null
  const t = await getT()
  return (
    <div className="style-part">
      <h3>{t('Endi uslubingizni tanlang')}</h3>
      <div className="style-row" role="group" aria-label={t('Uslub')}>
        <Glider at={value ?? ''} />
        {styles.map((s) => (
          <SoftLink key={s.key} href={href(s.key)} className="style" scroll={false} aria-current={value === s.key ? 'true' : undefined}>
            <span className="tile">{s.image && <img src={`/rasm/${s.image}-s.webp`} alt="" width="700" height="525" loading="lazy" />}</span>
            <strong>{t.own(s.label, s.label_ru)}</strong>
            {s.hint && <small>{t.own(s.hint, s.hint_ru)}</small>}
          </SoftLink>
        ))}
      </div>
    </div>
  )
}
