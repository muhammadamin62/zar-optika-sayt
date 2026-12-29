import Link from 'next/link'
import { styles } from '@/lib/styles.ts'
import { notFound } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { COLORS, GENDERS, KINDS, SHAPES } from '@/lib/const.ts'
import { all, one, type Frame, type FrameImage } from '@/lib/db.ts'
import { frameTitle } from '@/lib/frame.ts'
import { deleteFrame, mainImage, removeImage, saveFrame } from '../../../actions.ts'

const Options = ({ of }: { of: Record<string, string | { label: string }> }) =>
  Object.entries(of).map(([k, v]) => <option key={k} value={k}>{typeof v === 'string' ? v : v.label}</option>)

export default async function FrameEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ yangi?: string }> }) {
  await requireAdmin()
  const { id } = await params
  const f = id === 'yangi' ? null : one<Frame>('SELECT * FROM frames WHERE id = ?', Number(id) || 0)
  if (f === undefined) notFound()
  const images = f ? all<FrameImage>('SELECT * FROM frame_images WHERE frame_id = ? ORDER BY sort, id', f.id) : []
  const created = !!(await searchParams).yangi
  return (
    <>
      <Link href="/admin/opravalar" className="back">Opravalar</Link>
      <h1>{f ? frameTitle(f) : 'Yangi oprava'}</h1>
      {f && <p><Link href={`/admin/chegirmalar?ids=${f.id}#yangi`}>Shu opravaga chegirma qo‘yish</Link></p>}
      {created && <p className="ok">Oprava qo‘shildi. {f?.active ? <Link href={`/oprava/${f.slug}`} target="_blank">Saytda ko‘rish</Link> : null}</p>}
      {f && (
        <section className="panel glass">
          <h2>Rasmlar</h2>
          {images.length ? (
            <ul className="photos">
              {images.map((i, n) => (
                <li key={i.id}>
                  <div className="tile"><img src={`/rasm/${i.file}-s.webp`} alt={`${n + 1}-rasm`} width="280" height="210" /></div>
                  <div className="photo-actions">
                    {n === 0 ? <span>Asosiy rasm</span> : <ActionForm action={mainImage} label="Asosiy qilish" button="link"><input type="hidden" name="id" value={i.id} /></ActionForm>}
                    <ActionForm action={removeImage} label="O‘chirish" button="link link-danger" confirm="Rasm o‘chirilsinmi?"><input type="hidden" name="id" value={i.id} /></ActionForm>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>Hali rasm yo‘q. Pastdagi formada rasm tanlab, saqlang.</p>
          )}
        </section>
      )}
      <section className="panel glass">
        <ActionForm action={saveFrame} label={f ? 'Saqlash' : 'Oprava qo‘shish'} button="btn btn-main" className="form">
          {f && <input type="hidden" name="id" value={f.id} />}
          <label className="field span-all">
            <span>{f ? 'Rasm qo‘shish' : 'Rasmlar'}</span>
            <input type="file" name="photos" multiple accept="image/jpeg,image/png,image/webp" />
            <small>Uchta rasm yetadi: oldidan, yonidan va yuzda. Oq fonda, bir xil yorug‘likda oling. Birinchi rasm katalogda chiqadi.</small>
          </label>
          <label className="field"><span>Nomi yoki modeli</span><input name="name" maxLength={80} defaultValue={f?.name} /></label>
          <label className="field"><span>Brend, shart emas</span><input name="brand" maxLength={60} defaultValue={f?.brand} /></label>
          <label className="field"><span>Kodi, shart emas</span><input name="code" maxLength={40} defaultValue={f?.code} /><small>O‘zingiz uchun, xaridorga ko‘rinmaydi.</small></label>
          <label className="field"><span>Narxi, so‘m</span><input name="price" inputMode="numeric" defaultValue={f?.price} /></label>
          <label className="field"><span>Eski narxi, chegirma bo‘lsa</span><input name="old_price" inputMode="numeric" defaultValue={f?.old_price || ''} /><small>Saytda chizilgan holda va necha foiz arzonligi bilan chiqadi.</small></label>
          <label className="field"><span>Omborda nechta</span><input name="stock" inputMode="numeric" defaultValue={f?.stock ?? 1} /></label>
          <label className="field"><span>Shakli</span><select name="shape" defaultValue={f?.shape}><Options of={SHAPES} /></select></label>
          <label className="field"><span>Rangi</span><select name="color" defaultValue={f?.color}><Options of={COLORS} /></select></label>
          <label className="field"><span>Kim uchun</span><select name="gender" defaultValue={f?.gender}><Options of={GENDERS} /></select></label>
          <label className="field"><span>Bo‘limi</span><select name="kind" defaultValue={f?.kind}><Options of={KINDS} /></select></label>
          <label className="field"><span>Uslubi</span><select name="style" defaultValue={f?.style}><option value="">Belgilanmagan</option><Options of={styles()} /></select></label>
          <label className="field"><span>Materiali</span><input name="material" maxLength={60} placeholder="Metall, atsetat, plastik" defaultValue={f?.material} /></label>
          <fieldset className="span-all sizes">
            <legend>O‘lchami, mm. Oyoqchaning ichki tomonida yozilgan, masalan 52-18-140</legend>
            <label className="field"><span>Linza eni</span><input name="lens_width" inputMode="numeric" defaultValue={f?.lens_width ?? ''} /></label>
            <label className="field"><span>Ko‘prik</span><input name="bridge" inputMode="numeric" defaultValue={f?.bridge ?? ''} /></label>
            <label className="field"><span>Oyoqcha</span><input name="temple" inputMode="numeric" defaultValue={f?.temple ?? ''} /></label>
          </fieldset>
          <label className="field span-all"><span>Tavsif, shart emas</span><textarea name="description" rows={3} maxLength={2000} defaultValue={f?.description} /></label>
          <details className="span-all" open={!!(f?.name_ru || f?.description_ru)}>
            <summary>Ruscha matni, shart emas</summary>
            <div className="stack">
              <label className="field"><span>Ruscha nomi</span><input name="name_ru" maxLength={80} defaultValue={f?.name_ru} /><small>Bo‘sh qolsa, model nomi o‘zi chiqadi.</small></label>
              <label className="field"><span>Ruscha tavsifi</span><textarea name="description_ru" rows={3} maxLength={2000} defaultValue={f?.description_ru} /></label>
            </div>
          </details>
          <label className="check span-all"><input type="checkbox" name="active" defaultChecked={f ? !!f.active : true} />Saytda ko‘rinsin</label>
        </ActionForm>
      </section>
      {f && (
        <ActionForm action={deleteFrame} label="Opravani o‘chirish" button="link link-danger" confirm="Oprava va rasmlari butunlay o‘chirilsinmi? Eski buyurtmalar saqlanib qoladi.">
          <input type="hidden" name="id" value={f.id} />
        </ActionForm>
      )}
    </>
  )
}
