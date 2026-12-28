'use client'
import { toggleFav, useFavs } from '@/lib/saved.ts'
import { Icon } from './Icon.tsx'
import { useT } from './Til.tsx'

export function Heart({ id, title, text }: { id: number; title: string; text?: boolean }) {
  const t = useT()
  const on = useFavs().includes(id)
  return (
    <button type="button" className={text ? 'btn heart' : 'round heart'} aria-pressed={on} aria-label={text ? undefined : `${title}: ${t('sevimlilarga')}`} onClick={() => toggleFav(id)}>
      <Icon name="heart" size={20} />{text && t(on ? 'Sevimlilarda' : 'Sevimlilarga')}
    </button>
  )
}
