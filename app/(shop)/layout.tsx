import { SoftLink } from '@/components/SoftLink.tsx'
import { LangSwitch, TilProvider } from '@/components/Til.tsx'
import { Promo } from '@/components/Promo.tsx'
import { CallMe } from '@/components/CallMe.tsx'
import { Sheen } from '@/components/Sheen.tsx'
import { ImageRetry } from '@/components/ImageRetry.tsx'
import { Wordmark } from '@/components/Wordmark.tsx'
import { ShopNav } from '@/components/ShopNav.tsx'
import { phoneView } from '@/lib/const.ts'
import { settings } from '@/lib/db.ts'
import { getT, wordsOf } from '@/lib/til-server.ts'
import '../styles/shop.css'

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const s = settings()
  const t = await getT()
  const [address, hours] = [t.own(s.address, s.address_ru), t.own(s.work_hours, s.work_hours_ru)]
  return (
    <TilProvider lang={t.lang} words={wordsOf(t.lang)}>
      <Promo s={s} t={t} />
      <header className="top wrap">
        <div className="top-row glass glass-blur">
          <SoftLink href="/" className="brand">{s.shop_name}</SoftLink>
          <div className="top-side"><ShopNav place="top" /><LangSwitch /></div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="foot">
        <div className="foot-row wrap">
          <div>
            <h2>{t('Savolingiz bormi?')}</h2>
            {address && <p>{address}</p>}
            {hours && <p>{hours}</p>}
            <CallMe />
          </div>
          <div className="foot-links">
            {s.phone && <a href={`tel:${s.phone}`}>{phoneView(s.phone)}</a>}
            {s.tg_username && <a href={`https://t.me/${s.tg_username}`} target="_blank" rel="noreferrer">Telegram: @{s.tg_username}</a>}
            <SoftLink href="/buyurtmam">{t('Buyurtmam qayerda?')}</SoftLink>
            <SoftLink href="/shartlar">{t('To‘lov, yetkazish va qaytarish')}</SoftLink>
          </div>
        </div>
        <div className="wrap"><Wordmark name={s.shop_name} /></div>
      </footer>
      <ShopNav place="bottom" />
      <Sheen />
      <ImageRetry />
    </TilProvider>
  )
}
