import type { Metadata } from 'next'
import { Favourites } from '@/components/Favourites.tsx'
import { allCards } from '@/lib/catalog.ts'
import { getT } from '@/lib/til-server.ts'

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())('Sevimlilar'), robots: { index: false } })

export default async function FavouritesPage() {
  const t = await getT()
  return <div className="wrap"><h1 className="page-title">{t('Sevimlilar')}</h1><Favourites cards={allCards(t)} /></div>
}
