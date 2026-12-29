import { SoftLink } from '@/components/SoftLink.tsx'
import { styles as allStyles } from '@/lib/styles.ts'
import { CallMe } from '@/components/CallMe.tsx'
import { CatalogTools } from '@/components/CatalogTools.tsx'
import { FaceStrip } from '@/components/FaceStrip.tsx'
import { Sections } from '@/components/Sections.tsx'
import { StyleStrip } from '@/components/StyleStrip.tsx'
import { FrameCard } from '@/components/FrameCard.tsx'
import { Glider } from '@/components/Glider.tsx'
import { Hero } from '@/components/Hero.tsx'
import { MovingGrid } from '@/components/MovingGrid.tsx'
import { Showcase } from '@/components/Showcase.tsx'
import { ShapeIcon } from '@/components/ShapeIcon.tsx'
import { findFrames, overview, readQuery, showcase, toCards } from '@/lib/catalog.ts'
import { PREPAY, SHAPES, type Shape } from '@/lib/const.ts'
import { getT } from '@/lib/til-server.ts'

const STEPS = [
  ['Oprava va linzani tanlaysiz', 'Umumiy narx shu zahoti chiqadi.'],
  ['Retseptni yozasiz yoki rasmini yuklaysiz', 'Retseptingiz bo‘lmasa, qo‘ng‘iroqda aniqlashtiramiz.'],
  ['Sizga qo‘ng‘iroq qilamiz', 'Buyurtmani tasdiqlab, {n} foizini oldindan olamiz.'],
  ['Ko‘zoynak tayyor bo‘ladi', 'Olib ketasiz yoki yetkazib beramiz, qolganini shunda to‘laysiz.'],
]

/** Katalog bo'limlari: kalit va qiymat manzildagi parametr bilan bir xil. */
const TABS: { label: string; key?: 'jins' | 'tur'; value?: string }[] = [
  { label: 'Hammasi' }, { label: 'Ayollar', key: 'jins', value: 'ayol' }, { label: 'Erkaklar', key: 'jins', value: 'erkak' },
  { label: 'Bolalar', key: 'jins', value: 'bola' }, { label: 'Anti kompyuter', key: 'jins', value: 'kompyuter' }, { label: 'Quyoshdan himoya', key: 'tur', value: 'quyosh' },
]

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = readQuery(await searchParams)
  const t = await getT()
  const cards = toCards(findFrames(query), t)
  const { kids, sun, styles, sale, goes } = overview(query)
  const fresh = showcase(t)
  /** Bosilgan qiymat qo'yiladi, ikkinchi bosishda olinadi. */
  const toggle = (key: string, value: string) => {
    const q = new URLSearchParams(query)
    if (query[key] === value) q.delete(key)
    else q.set(key, value)
    return q.size ? `/?${q}` : '/'
  }
  const faceHref = (f: string) => {
    const href = toggle('yuz', f)
    return `${goes(f) ? href : href.replace(/uslub=[^&]*&?/, '')}#katalog`
  }
  const tabHref = (tab: (typeof TABS)[number]) => {
    const q = new URLSearchParams(query)
    q.delete('jins')
    q.delete('tur')
    if (tab.key) q.set(tab.key, tab.value!)
    return q.size ? `/?${q}` : '/'
  }
  const tabAt = query.tur ?? query.jins ?? ''
  return (
    <>
      <section className="hero wrap">
        <Hero />
        <p className="lead">{t('Oprava tanlang, linza qo‘shing va umumiy narxni darhol ko‘ring. Buyurtmadan keyin o‘zimiz qo‘ng‘iroq qilamiz.')}</p>
        <div className="actions">
          <SoftLink href="#katalog" className="btn btn-main">{t('Opravalarni ko‘rish')}</SoftLink>
          <CallMe />
        </div>
      </section>
      {fresh.length > 0 && <Showcase key={fresh.map((f) => f.id).join()} frames={fresh} />}
      <Sections kids={kids} sun={sun} />

      <section className="wrap catalog" id="katalog">
        <FaceStrip value={query.yuz} href={faceHref}>
          <StyleStrip value={query.uslub} styles={styles} href={(s) => toggle('uslub', s)} />
          {(query.yuz || query.uslub) && <p className="match"><strong>{t('{n} ta topildi', { n: cards.length })}</strong><SoftLink href="#royxat" className="btn btn-main">{t('Ko‘rish')}</SoftLink></p>}
        </FaceStrip>
        <h2 id="royxat">{t('Opravalar')}</h2>
        <nav className="tabs-shop glass" aria-label={t('Bo‘limlar')}>
          <Glider at={tabAt} />
          {TABS.map((tab) => <SoftLink key={tab.label} href={tabHref(tab)} scroll={false} aria-current={(tab.value ?? '') === tabAt ? 'page' : undefined}>{t(tab.label)}</SoftLink>)}
        </nav>
        <CatalogTools query={query} found={cards.length} sale={sale} styles={Object.values(allStyles()).map((s) => [s.key, t.own(s.label, s.label_ru)])} />
        <div className="shapes" role="group" aria-label={t('Oprava shakli')}>
          <Glider at={query.shakl ?? ''} />
          {(Object.keys(SHAPES) as Shape[]).map((s) => (
            <SoftLink key={s} href={toggle('shakl', s)} scroll={false} className="shape" aria-current={query.shakl === s ? 'true' : undefined}>
              <ShapeIcon shape={s} />
              {t(SHAPES[s])}
            </SoftLink>
          ))}
        </div>
        {cards.length ? (
          <MovingGrid>
            {cards.map((f, i) => <li key={f.id} data-id={f.id}><FrameCard f={f} eager={i < 3} /></li>)}
          </MovingGrid>
        ) : (
          <div className="empty glass">
            {Object.keys(query).length ? (
              <>
                <p>{t('Bu tanlov bo‘yicha oprava yo‘q. Bitta filtrni olib tashlang yoki nima qidirayotganingizni ayting, topib beramiz.')}</p>
                <CallMe topic={query.q ? `Qidirgan: ${query.q}` : 'Kerakli oprava topilmadi'} shown={query.q && `“${query.q}”`} />
              </>
            ) : <p>{t('Opravalar tez orada qo‘shiladi.')}</p>}
          </div>
        )}
      </section>

      <section className="wrap steps">
        <h2>{t('Buyurtma qanday beriladi')}</h2>
        <ol className="glass">{STEPS.map(([name, text]) => <li key={name}><strong>{t(name)}</strong><span>{t(text, { n: PREPAY })}</span></li>)}</ol>
      </section>
    </>
  )
}
