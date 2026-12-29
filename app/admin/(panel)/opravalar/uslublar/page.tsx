import Link from 'next/link'
import { ActionForm } from '@/components/ActionForm.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { styles, styleUse, type StyleRow } from '@/lib/styles.ts'
import { removeStyle, writeStyle } from '../../../actions.ts'

function StyleForm({ s }: { s?: StyleRow }) {
  return (
    <ActionForm action={writeStyle} label={s ? 'Saqlash' : 'Uslub qo‘shish'} className="form" button={s ? 'btn' : 'btn btn-main'} resetOnOk={!s}>
      {s && <input type="hidden" name="key" value={s.key} />}
      <label className="field"><span>Nomi</span><input name="label" maxLength={24} defaultValue={s?.label} placeholder={s ? undefined : 'Sport'} /></label>
      <label className="field"><span>Qisqa izoh, shart emas</span><input name="hint" maxLength={60} defaultValue={s?.hint} placeholder={s ? undefined : 'Harakatda qulay'} /></label>
      <label className="field"><span>Ruscha nomi, shart emas</span><input name="label_ru" maxLength={24} defaultValue={s?.label_ru} /></label>
      <label className="field"><span>Ruscha izoh, shart emas</span><input name="hint_ru" maxLength={60} defaultValue={s?.hint_ru} /></label>
    </ActionForm>
  )
}

export default async function Styles() {
  await requireAdmin()
  const use = styleUse()
  return (
    <>
      <Link href="/admin/opravalar" className="back">Opravalar</Link>
      <h1>Uslublar</h1>
      <p>Xaridor bosh sahifada shu uslublardan birini tanlaydi. Yangi uslub kamida bitta opravaga qo‘yilgach saytda chiqadi.</p>
      <section className="panel glass"><h2>Yangi uslub</h2><StyleForm /></section>
      {Object.values(styles()).map((s) => (
        <section key={s.key} className="panel glass">
          <h2>{s.label} <small>{use[s.key] ?? 0} ta oprava</small></h2>
          <StyleForm s={s} />
          <ActionForm action={removeStyle} label="O‘chirish" button="link link-danger" confirm={use[s.key] ? `${use[s.key]} ta oprava uslubsiz qoladi. O‘chirilsinmi?` : 'O‘chirilsinmi?'}><input type="hidden" name="key" value={s.key} /></ActionForm>
        </section>
      ))}
    </>
  )
}
