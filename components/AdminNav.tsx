'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Glider } from './Glider.tsx'
import { Icon, type IconName } from './Icon.tsx'

const LINKS: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: '/admin', label: 'Buyurtmalar', short: 'Buyurtma', icon: 'box' },
  { href: '/admin/opravalar', label: 'Opravalar', short: 'Oprava', icon: 'glasses' },
  { href: '/admin/linzalar', label: 'Linzalar', short: 'Linza', icon: 'lens' },
  { href: '/admin/chegirmalar', label: 'Chegirmalar', short: 'Chegirma', icon: 'percent' },
  { href: '/admin/hisobot', label: 'Hisobot', short: 'Hisobot', icon: 'chart' },
  { href: '/admin/sozlamalar', label: 'Sozlamalar', short: 'Sozlama', icon: 'gear' },
]

/** Kompyuterda tepada, telefonda pastda turadi. `fresh`: javobingizni kutayotgan buyurtma va qo'ng'iroqlar soni. */
export function AdminNav({ fresh }: { fresh: number }) {
  const path = usePathname()
  return (
    <nav className="admin-nav" aria-label="Admin">
      <Glider at={path} />
      {LINKS.map(({ href, label, short, icon }) => {
        const on = href === '/admin' ? path === href || path.startsWith('/admin/buyurtma') : path.startsWith(href)
        return (
          <Link key={href} href={href} aria-current={on ? 'page' : undefined}>
            <span className="nav-icon"><Icon name={icon} size={20} />{href === '/admin' && fresh > 0 && <span className="cart-count">{fresh}</span>}</span>
            <span className="long">{label}</span><span className="short" aria-hidden="true">{short}</span>
          </Link>
        )
      })}
    </nav>
  )
}

/** Yangi buyurtmalar sahifani yangilamasdan ko'rinishi uchun. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter()
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === 'visible' && router.refresh(), seconds * 1000)
    return () => clearInterval(id)
  }, [router, seconds])
  return null
}
