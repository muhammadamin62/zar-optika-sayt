import { ActionForm } from '@/components/ActionForm.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { all, type Lens } from '@/lib/db.ts'
import { deleteLens, saveLens } from '../../actions.ts'

function LensForm({ l }: { l?: Lens }) {
  return (
    <ActionForm action={saveLens} label={l ? 'Saqlash' : 'Linza qo‘shish'} className="form lens-form" button={l ? 'btn' : 'btn btn-main'} resetOnOk={!l}>
      {l && <input type="hidden" name="id" value={l.id} />}
      <label className="field"><span>Nomi</span><input name="name" maxLength={80} defaultValue={l?.name} /></label>
      <label className="field"><span>Juftining narxi, so‘m</span><input name="price" inputMode="numeric" defaultValue={l?.price} /></label>
      <label className="field span-all"><span>Qisqa tushuntirish</span><input name="description" maxLength={300} defaultValue={l?.description} /></label>
      <label className="field"><span>Ruscha nomi, shart emas</span><input name="name_ru" maxLength={80} defaultValue={l?.name_ru} /></label>
      <label className="field"><span>Ruscha tushuntirish, shart emas</span><input name="description_ru" maxLength={300} defaultValue={l?.description_ru} /></label>
      <label className="check"><input type="checkbox" name="needs_rx" defaultChecked={l ? !!l.needs_rx : true} />Retsept kerak</label>
      <label className="check"><input type="checkbox" name="active" defaultChecked={l ? !!l.active : true} />Saytda ko‘rinsin</label>
    </ActionForm>
  )
}

export default async function Lenses() {
  await requireAdmin()
  const lenses = all<Lens>('SELECT * FROM lenses ORDER BY sort, id')
  return (
    <>
      <h1>Linzalar</h1>
      <p>Bu ro‘yxatdan xaridor linza turini tanlaydi. Narx ikkala ko‘z uchun yoziladi. Linzaga chegirmani “Chegirmalar” bo‘limida qo‘yasiz.</p>
      {lenses.map((l) => (
        <section key={l.id} className="panel glass">
          <h2>{l.name}{l.sample ? <small> namuna</small> : null}</h2>
          <LensForm l={l} />
          <ActionForm action={deleteLens} label="O‘chirish" button="link link-danger" confirm="Linza o‘chirilsinmi?"><input type="hidden" name="id" value={l.id} /></ActionForm>
        </section>
      ))}
      <section className="panel glass"><h2>Yangi linza</h2><LensForm /></section>
    </>
  )
}
