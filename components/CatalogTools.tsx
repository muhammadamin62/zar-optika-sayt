'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { COLORS, FACES, GENDERS, KINDS, PRICE_RANGES, SHAPES, SIZES, type Color, type Gender, type Kind, type Shape, type Size } from '@/lib/const.ts'
import { Icon } from './Icon.tsx'
import { useT } from './Til.tsx'

type Query = Record<string, string>
const SORTS: Record<string, string> = { arzon: 'Avval arzoni', qimmat: 'Avval qimmati' }
const FIELDS: { key: string; label: string; any: string; options: [string, string][] }[] = [
  { key: 'uslub', label: 'Uslub', any: 'Hammasi', options: [] },
  { key: 'rang', label: 'Rang', any: 'Hammasi', options: Object.entries(COLORS).map(([k, v]) => [k, v.label]) },
  { key: 'olcham', label: 'Kattaligi', any: 'Hammasi', options: Object.entries(SIZES).map(([k, v]) => [k, v.label]) },
  { key: 'narx', label: 'Narx, so‘m', any: 'Hammasi', options: Object.entries(PRICE_RANGES).map(([k, v]) => [k, v.label]) },
  { key: 'tartib', label: 'Tartib', any: 'Avval yangisi', options: Object.entries(SORTS) },
]
/** Tanlangan filtrning odam o'qiydigan nomi. */
const LABEL: Record<string, (v: string) => string> = {
  q: (v) => `“${v}”`, tur: (v) => KINDS[v as Kind], uslub: (v) => v, yuz: (v) => FACES[v].label, shakl: (v) => SHAPES[v as Shape], jins: (v) => GENDERS[v as Gender], rang: (v) => COLORS[v as Color].label,
  olcham: (v) => SIZES[v as Size].label, narx: (v) => PRICE_RANGES[v].label, chegirma: () => 'Chegirmada',
}

export function CatalogTools({ query, found, sale, styles }: { query: Query; found: number; sale: boolean; styles: [string, string][] }) {
  const t = useT()
  const router = useRouter()
  const [busy, start] = useTransition()
  const [open, setOpen] = useState(false)
  const timer = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  // Qidiruv boshqa joydan tozalansa, katak ham bo'shaydi. Odam yozayotgan paytda tegmaymiz.
  useEffect(() => { if (input.current && document.activeElement !== input.current) input.current.value = query.q ?? '' }, [query.q])

  const set = (change: Query) => {
    const q = new URLSearchParams(query)
    for (const [k, v] of Object.entries(change)) { if (v) q.set(k, v); else q.delete(k) }
    start(() => router.replace(q.size ? `/?${q}` : '/', { scroll: false }))
  }
  const type = (v: string) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => set({ q: v.trim() }), 300)
  }
  const chosen = Object.keys(query).filter((k) => k in LABEL)
  const nameOf = (k: string) => (k === 'uslub' ? styles.find(([v]) => v === query.uslub)?.[1] ?? '' : LABEL[k](query[k]))
  const inFields = FIELDS.filter((f) => query[f.key]).length

  return (
    <div className="tools" data-busy={busy || undefined}>
      <div className="tools-row">
        <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); clearTimeout(timer.current); set({ q: input.current?.value.trim() ?? '' }); input.current?.blur() }}>
          <Icon name="search" />
          <input ref={input} type="search" name="q" defaultValue={query.q} maxLength={60} placeholder={t('Model, shakl yoki rang')} aria-label={t('Oprava qidirish')} enterKeyHint="search" onChange={(e) => type(e.target.value)} />
        </form>
        {sale && <button type="button" className="btn" aria-pressed={!!query.chegirma} onClick={() => set({ chegirma: query.chegirma ? '' : '1' })}>{t('Chegirmada')}</button>}
        <button type="button" className="btn tools-toggle" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="tune" size={20} />{t('Filtr')}{inFields > 0 && ` (${inFields})`}</button>
      </div>
      <div className="filters" data-open={open || undefined}>
        {FIELDS.map((f) => (
          <label key={f.key} className="filter" data-on={query[f.key] ? '' : undefined}>
            <span>{t(f.label)}</span>
            <select value={query[f.key] ?? ''} onChange={(e) => set({ [f.key]: e.target.value })}>
              <option value="">{t(f.any)}</option>
              {(f.key === 'uslub' ? styles : f.options).map(([v, l]) => <option key={v} value={v}>{t(l)}{f.key === 'olcham' && `, ${t(SIZES[v as Size].hint)}`}</option>)}
            </select>
          </label>
        ))}
      </div>
      {chosen.length > 0 && (
        <div className="found">
          <p role="status">{t('{n} ta topildi', { n: found })}</p>
          {chosen.map((k) => (
            <button key={k} type="button" className="chip" aria-label={t('{nom} filtrini olib tashlash', { nom: t(nameOf(k)) })} onClick={() => set({ [k]: '' })}>{t(nameOf(k))}<Icon name="close" size={16} /></button>
          ))}
          {chosen.length > 1 && <button type="button" className="link" onClick={() => set(Object.fromEntries(chosen.map((k) => [k, ''])))}>{t('Hammasini tozalash')}</button>}
        </div>
      )}
    </div>
  )
}
