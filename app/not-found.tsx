import Link from 'next/link'
import { getT } from '@/lib/til-server.ts'

export default async function NotFound() {
  const t = await getT()
  return (
    <main className="wrap prose"><div className="glass">
      <h1>{t('Bunday sahifa yo‘q')}</h1>
      <p>{t('Havola eskirgan yoki tovar olib tashlangan bo‘lishi mumkin.')}</p>
      <p><Link href="/" className="btn">{t('Opravalarni ko‘rish')}</Link></p>
    </div></main>
  )
}
