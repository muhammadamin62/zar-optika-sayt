import Link from 'next/link'
import { ActionForm } from '@/components/ActionForm.tsx'
import { BulkBar } from '@/components/BulkBar.tsx'
import { Stepper } from '@/components/Stepper.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { wordsWhere } from '@/lib/catalog.ts'
import { COLORS, GENDERS, has, KINDS, money, SHAPES } from '@/lib/const.ts'
import { all, FRAME_CARD_SQL, one, type FrameCard } from '@/lib/db.ts'
import { discount, frameTitle } from '@/lib/frame.ts'
import { priceFrames } from '@/lib/sales.ts'
import { styles } from '@/lib/styles.ts'
import { deleteSamples } from '../../actions.ts'

const TABS = {
  bola: { label: 'Bolalar', sql: `f.gender = 'bola'` },
  quyosh: { label: 'Quyosh', sql: `f.kind = 'quyosh'` },
  yashirin: { label: 'Yashirilgan', sql: 'f.active = 0' },
}

export default async function Frames({ searchParams }: { searchParams: Promise<{ q?: string; qoldiq?: string; bolim?: string }> }) {
  await requireAdmin()
  const sp = await searchParams
  const q = (sp.q ?? '').trim().slice(0, 60)
  const few = sp.qoldiq === 'oz'
  const words = wordsWhere(q)
  const tab = has(TABS, sp.bolim) ? sp.bolim : null
  const frames = priceFrames(all<FrameCard>(`${FRAME_CARD_SQL} WHERE ${words.sql}${few ? ' AND f.stock <= 1 AND f.sample = 0' : ''}${tab ? ` AND ${TABS[tab].sql}` : ''} ORDER BY f.sample, f.id DESC`, ...words.args))
  const list = styles()
  const samples = one<{ n: number }>('SELECT COUNT(*) AS n FROM frames WHERE sample = 1')!.n
  return (
    <>
      <div className="title-row">
        <h1>Opravalar</h1>
        <div className="title-acts"><Link href="/admin/opravalar/uslublar" className="btn">Uslublar</Link><Link href="/admin/opravalar/yangi" className="btn btn-main">Oprava qo‘shish</Link></div>
      </div>
      {samples > 0 && (
        <div className="note">
          <p>{samples} ta oprava namuna. O‘z tovarlaringizni kiritgach, namunalarni bir bosishda o‘chirasiz. O‘zgartirib saqlagan namunangiz o‘zingizniki bo‘lib qoladi.</p>
          <ActionForm action={deleteSamples} label="Namunalarni o‘chirish" confirm="Namuna oprava va linzalar butunlay o‘chirilsinmi?" />
        </div>
      )}
      <div className="bar">
        <div className="tabs">
          <Link href="/admin/opravalar" aria-current={!few && !q && !tab ? 'page' : undefined}>Hammasi</Link>
          <Link href="/admin/opravalar?qoldiq=oz" aria-current={few ? 'page' : undefined}>Tugayotgani</Link>
          {Object.entries(TABS).map(([k, t]) => <Link key={k} href={`/admin/opravalar?bolim=${k}`} aria-current={tab === k ? 'page' : undefined}>{t.label}</Link>)}
        </div>
        <form className="search" role="search">
          <input type="search" name="q" defaultValue={q} placeholder="Model, kod, rang" aria-label="Oprava qidirish" />
          <button className="btn">Qidirish</button>
        </form>
      </div>
      {frames.length > 0 && <BulkBar styles={list} key={`${q}${few}${tab}`} />}
      {frames.length ? (
        <ul className="rows glass">
          {frames.map((f) => (
            <li key={f.id} className="stock-line">
              <input type="checkbox" data-pick="" value={f.id} aria-label={`${frameTitle(f)}: belgilash`} />
              <Link href={`/admin/opravalar/${f.id}`} className="stock-row">
                <span className="tile">{f.image && <img src={`/rasm/${f.image}-s.webp`} alt="" width="96" height="72" loading="lazy" />}</span>
                <span className="stock-name">{frameTitle(f)}<small>{f.code && `Kod ${f.code}, `}{f.kind === 'quyosh' ? `${KINDS.quyosh}, ` : ''}{SHAPES[f.shape]}, {COLORS[f.color].label.toLowerCase()}, {GENDERS[f.gender].toLowerCase()}{list[f.style] && `, ${list[f.style].label.toLowerCase()}`}{f.top ? ', vitrinada' : ''}{f.active ? '' : ', yashirilgan'}{f.sample ? ', namuna' : ''}</small></span>
                <span className="stock-price">{money(f.price)}{f.old_price > f.price && <small>{f.sale ? f.sale.name : 'chegirma'} −{discount(f.price, f.old_price)}%</small>}</span>
              </Link>
              <Stepper id={f.id} stock={f.stock} title={frameTitle(f)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty glass">{q || few || tab ? 'Hech narsa topilmadi.' : 'Hali oprava yo‘q. “Oprava qo‘shish” tugmasini bosing yoki botga rasm yuboring.'}</p>
      )}
    </>
  )
}
