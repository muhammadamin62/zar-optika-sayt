import Link from 'next/link'
import { AdminNav } from '@/components/AdminNav.tsx'
import { requireAdmin } from '@/lib/auth.ts'
import { openCalls } from '@/lib/calls.ts'
import { one, settings } from '@/lib/db.ts'
import { logout } from '../actions.ts'

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  const fresh = one<{ n: number }>(`SELECT COUNT(*) AS n FROM orders WHERE status = 'yangi'`)!.n
  return (
    <div className="admin">
      <header className="admin-top glass glass-blur">
        <Link href="/admin" className="brand">{settings().shop_name}</Link>
        <AdminNav fresh={fresh + openCalls().length} />
        <div className="admin-out">
          <Link href="/" target="_blank">Saytni ochish</Link>
          <form action={logout}><button className="link">Chiqish</button></form>
        </div>
      </header>
      <main className="admin-main">{children}</main>
    </div>
  )
}
