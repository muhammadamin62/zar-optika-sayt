import Link from 'next/link'
import { ActionForm } from '@/components/ActionForm.tsx'
import { SaleForm } from '@/components/SaleForm.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { dateView, money } from '@/lib/const.ts'
import { all, FRAME_CARD_SQL, type FrameCard, type Lens } from '@/lib/db.ts'
import { frameTitle } from '@/lib/frame.ts'
import { SALE_STATES, saleIds, saleState, saleText } from '@/lib/sale-rule.ts'
import { allSales, brands, covered, targetText } from '@/lib/sales.ts'
import { styles } from '@/lib/styles.ts'
import { deleteSale, switchSale } from '../../actions.ts'

export default async function Sales({ searchParams }: { searchParams: Promise<{ ids?: string; id?: string }> }) {
  await requireAdmin()
  const sp = await searchParams
  const sales = allSales()
  const editing = sales.find((s) => String(s.id) === sp.id)
  const ids = saleIds(String(sp.ids ?? '')).join(',')
  const frames = all<FrameCard>(`${FRAME_CARD_SQL} WHERE f.active = 1 ORDER BY f.id DESC`).map((f) =>
    ({ id: f.id, title: frameTitle(f), kind: f.kind, gender: f.gender, brand: f.brand, shape: f.shape, style: f.style, price: f.price, image: f.image }))
  const lenses = all<Lens>('SELECT * FROM lenses WHERE active = 1 ORDER BY sort, id').map(({ id, name, price }) => ({ id, name, price }))
  return (
    <>
      <h1>Chegirmalar</h1>
      <p>Istalgan paytda, istalgan tovarga chegirma qo‘yasiz. Asl narx o‘zgarmaydi: chegirma tugasa, eski narx o‘zi qaytadi. Bitta tovarga bir nechta chegirma to‘g‘ri kelsa, eng arzon narx ishlaydi.</p>
      {sales.length > 0 && (
        <ul className="rows glass sales">
          {sales.map((s) => {
            const state = saleState(s)
            const live = state === 'ishlayapti' || state === 'kutyapti'
            return (
              <li key={s.id} className="sale-line">
                <strong className="sale-cut">{saleText(s, money)}</strong>
                <div>
                  <strong>{s.name}</strong>
                  <small>{targetText(s)}, {covered(s)}</small>
                  <small>{state === 'kutyapti' ? `${dateView(s.starts_at)} dan` : `${dateView(s.starts_at)} dan beri`}{s.ends_at ? `, ${dateView(s.ends_at)} gacha` : ', muddatsiz'}{s.banner ? ', saytda e’lon qilingan' : ''}</small>
                </div>
                <span className="sale-state" data-state={state}>{SALE_STATES[state]}</span>
                <div className="sale-acts">
                  <ActionForm action={switchSale} label={live ? 'To‘xtatish' : 'Yoqish'}><input type="hidden" name="id" value={s.id} /></ActionForm>
                  <Link href={`/admin/chegirmalar?id=${s.id}#yangi`} className="link">O‘zgartirish</Link>
                  <ActionForm action={deleteSale} label="O‘chirish" button="link link-danger" confirm="O‘chirilsinmi?"><input type="hidden" name="id" value={s.id} /></ActionForm>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <section className="panel glass" id="yangi">
        <h2>{editing ? `“${editing.name}” chegirmasini o‘zgartirish` : 'Yangi chegirma'}</h2>
        <SaleForm key={editing?.id ?? `yangi-${ids}`} sale={editing} ids={ids} frames={frames} lenses={lenses} brands={brands()} styles={styles()} />
        {editing && <p><Link href="/admin/chegirmalar#yangi">Buning o‘rniga yangisini qo‘shish</Link></p>}
      </section>
    </>
  )
}
