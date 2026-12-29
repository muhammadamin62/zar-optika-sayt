'use client'
import { useMemo, useState } from 'react'
import { saveSale } from '@/app/admin/actions.ts'
import { money } from '@/lib/const.ts'
import { cutPrice, fits, saleIds, TARGETS, TARGET_VALUES, toLocal, type Sale, type SaleItem, type SaleKind, type Target } from '@/lib/sale-rule.ts'
import { ActionForm } from './ActionForm.tsx'

export type PickFrame = SaleItem & { title: string; price: number; image: string | null }
export type PickLens = { id: number; name: string; price: number }
type Props = { sale?: Sale; frames: PickFrame[]; lenses: PickLens[]; brands: string[]; styles: Record<string, { label: string }>; ids?: string }

/** Chegirma formasi: nimaga tushishi va yangi narx saqlashdan oldin ko'rinadi. */
export function SaleForm({ sale, frames, lenses, brands, styles, ids = '' }: Props) {
  const [target, setTarget] = useState<Target>(sale?.target ?? (ids ? 'tanlangan' : 'hammasi'))
  const [value, setValue] = useState(sale?.target_value ?? ids)
  const [kind, setKind] = useState<SaleKind>(sale?.kind ?? 'foiz')
  const [amount, setAmount] = useState(sale ? String(sale.value) : '20')
  const [find, setFind] = useState('')
  const list = target === 'brend' ? Object.fromEntries(brands.map((b) => [b, b])) : target === 'uslub' ? styles : TARGET_VALUES[target]
  const at = list && !(value in list) ? Object.keys(list)[0] ?? '' : value
  const picked = target === 'tanlangan' ? saleIds(value) : []
  const rule = { kind, value: Number(amount.replace(/[\s\u00a0]/g, '')) || 0, target, target_value: at }
  const hit = target === 'linza' ? lenses.filter((l) => !at || saleIds(at).includes(l.id)) : frames.filter((f) => fits(rule, f))
  const sample = hit[0]
  const shown = useMemo(() => frames.filter((f) => f.title.toLowerCase().includes(find.trim().toLowerCase())), [frames, find])
  const toggle = (id: number) => setValue((picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]).join(','))
  const change = (t: Target) => { setTarget(t); setValue(t === 'tanlangan' ? ids : '') }

  return (
    <ActionForm action={saveSale} label={sale ? 'Saqlash' : 'Chegirmani ishga tushirish'} button="btn btn-main" className="form sale-form">
      {sale && <input type="hidden" name="id" value={sale.id} />}
      <input type="hidden" name="target_value" value={at} />
      <label className="field"><span>Nomi, saytda ko‘rinadi</span><input name="name" maxLength={60} defaultValue={sale?.name} placeholder="Yangi yil chegirmasi" /></label>
      <label className="field"><span>Ruscha nomi, shart emas</span><input name="name_ru" maxLength={60} defaultValue={sale?.name_ru} placeholder="Новогодняя скидка" /></label>
      <label className="field">
        <span>Qancha</span>
        <span className="amount">
          <input name="value" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <select name="kind" value={kind} aria-label="Foiz yoki so‘m" onChange={(e) => { setKind(e.target.value as SaleKind); setAmount(e.target.value === 'foiz' ? '20' : '20000') }}><option value="foiz">foiz</option><option value="sum">so‘m</option></select>
        </span>
      </label>
      <label className="field"><span>Nimaga</span><select name="target" value={target} onChange={(e) => change(e.target.value as Target)}>{Object.entries(TARGETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {list && (
        <label className="field span-all"><span>{TARGETS[target]}</span><select value={at} onChange={(e) => setValue(e.target.value)}>{Object.entries(list).map(([k, v]) => <option key={k} value={k}>{typeof v === 'string' ? v : v.label}</option>)}</select></label>
      )}
      {target === 'linza' && (
        <label className="field span-all"><span>Qaysi linza</span><select value={at} onChange={(e) => setValue(e.target.value)}><option value="">Hammasi</option>{lenses.map((l) => <option key={l.id} value={l.id}>{l.name}, {money(l.price)}</option>)}</select></label>
      )}
      {target === 'tanlangan' && (
        <div className="span-all pick">
          <label className="field"><span>Opravalarni belgilang, hozir {picked.length} ta</span><input type="search" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Model nomi" /></label>
          <ul>
            {shown.map((f) => (
              <li key={f.id}><label><input type="checkbox" checked={picked.includes(f.id)} onChange={() => toggle(f.id)} /><span className="tile">{f.image && <img src={`/rasm/${f.image}-s.webp`} alt="" width="96" height="72" loading="lazy" />}</span><span>{f.title}</span></label></li>
            ))}
          </ul>
        </div>
      )}
      <label className="field"><span>Boshlanishi, bo‘sh bo‘lsa hozir</span><input type="datetime-local" name="starts" defaultValue={sale && toLocal(sale.starts_at)} /></label>
      <label className="field"><span>Tugashi, bo‘sh bo‘lsa o‘zingiz to‘xtatasiz</span><input type="datetime-local" name="ends" defaultValue={sale && toLocal(sale.ends_at)} /></label>
      <label className="check span-all"><input type="checkbox" name="banner" defaultChecked={sale ? !!sale.banner : true} />Sayt tepasida e’lon qilib ko‘rsatilsin</label>
      <p className="span-all preview" role="status">
        {!hit.length ? 'Bu tanlovga hozir hech narsa to‘g‘ri kelmaydi.' : <>
          <strong>{hit.length} ta {target === 'linza' ? 'linzaga' : 'opravaga'}</strong> tushadi.{' '}
          {sample && rule.value > 0 && <>Masalan: <s>{money(sample.price)}</s> <strong>{money(cutPrice(sample.price, rule))}</strong></>}
        </>}
      </p>
    </ActionForm>
  )
}
