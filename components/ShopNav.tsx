'use client'
import { SoftLink } from './SoftLink.tsx'
import { usePathname } from 'next/navigation'
import { useCart } from '@/lib/cart.ts'
import { useFavs } from '@/lib/saved.ts'
import { Glider } from './Glider.tsx'
import { Icon, type IconName } from './Icon.tsx'
import { useT } from './Til.tsx'

const LINKS: { href: string; path: string; label: string; icon: IconName }[] = [
  { href: '/#katalog', path: '/', label: 'Opravalar', icon: 'glasses' },
  { href: '/buyurtmam', path: '/buyurtma', label: 'Buyurtmam', icon: 'box' },
  { href: '/sevimli', path: '/sevimli', label: 'Sevimlilar', icon: 'heart' },
  { href: '/savat', path: '/savat', label: 'Savat', icon: 'cart' },
]

/** Kompyuterda tepada, telefonda bosh barmoq yetadigan joyda, pastda turadi. */
export function ShopNav({ place }: { place: 'top' | 'bottom' }) {
  const t = useT()
  const at = usePathname()
  const count: Record<string, number> = { '/savat': useCart().length, '/sevimli': useFavs().length }
  return (
    <nav className={`nav nav-${place}`} aria-label={t(place === 'top' ? 'Asosiy' : 'Pastki menyu')}>
      <Glider at={at} />
      {LINKS.map((l) => {
        const on = l.path === '/' ? at === '/' || at.startsWith('/oprava') : at.startsWith(l.path)
        return (
          <SoftLink key={l.href} href={l.href} aria-current={on ? 'page' : undefined}>
            <span className="nav-icon"><Icon name={l.icon} />{count[l.path] > 0 && <span className="cart-count">{count[l.path]}</span>}</span>
            {t(l.label)}
          </SoftLink>
        )
      })}
    </nav>
  )
}
