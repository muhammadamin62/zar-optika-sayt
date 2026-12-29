'use client'
import { SoftLink } from './SoftLink.tsx'
import { useEffect } from 'react'
import type { CardData } from '@/lib/frame.ts'
import { keepFavs, useFavs } from '@/lib/saved.ts'
import { useReady } from '@/lib/store.ts'
import { FrameCard } from './FrameCard.tsx'
import { useT } from './Til.tsx'

export function Favourites({ cards }: { cards: CardData[] }) {
  const t = useT()
  const favs = useFavs()
  const ready = useReady()
  const stale = ready && favs.some((id) => !cards.some((c) => c.id === id))
  useEffect(() => {
    if (stale) keepFavs(new Set(cards.map((c) => c.id)))
  }, [stale, cards])
  if (!ready) return <p className="empty">{t('Sevimlilar ochilmoqda…')}</p>
  const list = favs.flatMap((id) => cards.find((c) => c.id === id) ?? [])
  if (!list.length)
    return (
      <div className="empty glass">
        <p>{t('Hali hech narsa tanlanmagan. Yoqqan opravadagi yurakchani bosing, u shu yerda saqlanadi.')}</p>
        <SoftLink href="/#katalog" className="btn btn-main">{t('Opravalarni ko‘rish')}</SoftLink>
      </div>
    )
  return <ul className="grid">{list.map((f) => <li key={f.id}><FrameCard f={f} eager /></li>)}</ul>
}
