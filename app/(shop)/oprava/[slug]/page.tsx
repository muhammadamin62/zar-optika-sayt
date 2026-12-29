import type { Metadata } from 'next'
import { styles } from '@/lib/styles.ts'
import { SoftLink } from '@/components/SoftLink.tsx'
import { notFound } from 'next/navigation'
import { CallMe } from '@/components/CallMe.tsx'
import { FrameCard } from '@/components/FrameCard.tsx'
import { Gallery } from '@/components/Gallery.tsx'
import { Heart } from '@/components/Heart.tsx'
import { LensPicker } from '@/components/LensPicker.tsx'
import { ShareButton } from '@/components/ShareButton.tsx'
import { SizeGuide } from '@/components/SizeGuide.tsx'
import { facesFor, related, shopFrame, shopLenses, titleOf } from '@/lib/catalog.ts'
import { COLORS, FACES, GENDERS, KINDS, SHAPES } from '@/lib/const.ts'
import { all, type FrameImage } from '@/lib/db.ts'
import { discount, frameTitle } from '@/lib/frame.ts'
import { getT } from '@/lib/til-server.ts'
import { publicSite } from '@/lib/telegram.ts'

type Props = { params: Promise<{ slug: string }> }
const photos = (id: number) => all<FrameImage>('SELECT * FROM frame_images WHERE frame_id = ? ORDER BY sort, id', id).map((i) => i.file)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = shopFrame((await params).slug)
  if (!f) return {}
  const t = await getT()
  const [title, image] = [titleOf(f, t), photos(f.id)[0]]
  const description = t('{shakl} oprava, {narx}. Linza bilan narxini darhol hisoblang.', { shakl: t(SHAPES[f.shape]), narx: t.money(f.price) })
  return { title, description, openGraph: { title, description, images: image && publicSite() ? [`/rasm/${image}.webp`] : [] } }
}

export default async function FramePage({ params }: Props) {
  const f = shopFrame((await params).slug)
  if (!f) notFound()
  const t = await getT()
  const title = titleOf(f, t)
  const plain = frameTitle(f) // egasiga boradigan xabarda nom o'zbekcha turadi
  const text = t.own(f.description, f.description_ru)
  const sun = f.kind === 'quyosh'
  const { colors, family, similar } = related(f, t)
  const off = discount(f.price, f.old_price)
  const style = styles()[f.style]
  return (
    <div className="wrap">
      <div className="product">
        <div className="product-view">
          <Gallery id={f.id} files={photos(f.id)} name={title} shape={f.shape} />
          {f.lens_width && f.bridge && f.temple && <SizeGuide shape={f.shape} lens={f.lens_width} bridge={f.bridge} temple={f.temple} />}
        </div>
        <div className="product-info">
          <SoftLink href="/#katalog" className="back">{t('Barcha opravalar')}</SoftLink>
          <h1>{title}</h1>
          <p className="product-price">{t.money(f.price)}{off > 0 && <> <s>{t.money(f.old_price)}</s> <span className="off">−{off}%</span></>}</p>
          {f.sale && <p className="deal"><strong>{t.own(f.sale.name, f.sale.name_ru)}</strong>{f.sale.ends_at && `, ${t('{sana} gacha', { sana: t.date(f.sale.ends_at) })}`}</p>}
          {text && <p>{text}</p>}
          {colors.length > 0 && (
            <div className="variants">
              <p>{t('Rangi')}: <strong>{t(COLORS[f.color].label)}</strong></p>
              <div>
                {family.map((c) => (
                  <SoftLink key={c.id} href={`/oprava/${c.slug}`} aria-label={`${t('Rangi')}: ${t(COLORS[c.color].label)}`} aria-current={c.id === f.id ? 'true' : undefined}>
                    <span className="tile">{c.image && <img src={`/rasm/${c.image}-s.webp`} alt="" width="140" height="105" />}</span>
                    {t(COLORS[c.color].label)}
                  </SoftLink>
                ))}
              </div>
            </div>
          )}
          <div className="actions">
            <Heart id={f.id} title={title} text />
            <ShareButton title={title} />
          </div>
          <dl className="specs">
            {sun && <div><dt>{t('Turi')}</dt><dd>{t(KINDS.quyosh)}</dd></div>}
            <div><dt>{t('Shakli')}</dt><dd>{t(SHAPES[f.shape])}</dd></div>
            {style && <div><dt>{t('Uslubi')}</dt><dd><SoftLink href={`/?uslub=${f.style}#royxat`}>{t.own(style.label, style.label_ru)}</SoftLink></dd></div>}
            <div><dt>{t('Rangi')}</dt><dd><i className="dot" style={{ background: COLORS[f.color].hex }} />{t(COLORS[f.color].label)}</dd></div>
            {f.material && <div><dt>{t('Materiali')}</dt><dd>{t(f.material)}</dd></div>}
            <div><dt>{t('Kim uchun')}</dt><dd>{t(GENDERS[f.gender])}</dd></div>
          </dl>
          <div className="suits">
            <h2>{t('Qaysi yuzga yarashadi')}</h2>
            <ul>
              {facesFor(f.shape).map((k) => (
                <li key={k}><SoftLink href={`/?yuz=${k}#katalog`}><img src={`/yuz/${k}-taqilgan.webp`} alt="" width="480" height="576" loading="lazy" />{t(FACES[k].label).replace(/ yuz$| лицо$/, '')}</SoftLink></li>
              ))}
            </ul>
          </div>
          {f.stock > 0 ? (
            <LensPicker frame={{ id: f.id, price: f.price, sun }} lenses={shopLenses(t)} help={<CallMe topic={`Linza tanlash, ${plain}`} shown={title} label="Qaysi linza kerakligini so‘rash" className="link" />} />
          ) : (
            <div className="note">
              <p>{t('Bu oprava hozir yo‘q. Raqamingizni qoldirsangiz, kelganda aytamiz.')}</p>
              <CallMe topic={`${plain} qachon keladi`} shown={title} label="Kelganda xabar bering" className="btn btn-main" />
            </div>
          )}
        </div>
      </div>
      {similar.length > 0 && (
        <section className="similar">
          <h2>{t('O‘xshash opravalar')}</h2>
          <ul className="grid grid-4">{similar.map((x) => <li key={x.id}><FrameCard f={x} /></li>)}</ul>
        </section>
      )}
    </div>
  )
}
