import { ActionForm } from '@/components/ActionForm.tsx'
import { requireAdmin, sessions } from '@/lib/auth.ts'
import { backupState } from '@/lib/backup.ts'
import { dateView, phoneView } from '@/lib/const.ts'
import { settings } from '@/lib/db.ts'
import { botHasToken, botHealth, recentChats } from '@/lib/telegram.ts'
import { backupNow, changePassword, connectChat, logoutOthers, saveBackup, saveDaily, saveSettings, testBot } from '../../actions.ts'

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ chat?: string }> }) {
  await requireAdmin()
  const s = settings()
  const token = botHasToken()
  const look = token && (!s.tg_chat_id || !!(await searchParams).chat)
  const found = look ? recentChats() : null
  const bot = botHealth()
  const devices = await sessions()
  const copy = backupState()
  return (
    <>
      <h1>Sozlamalar</h1>
      <section className="panel glass">
        <h2>Do‘kon</h2>
        <ActionForm action={saveSettings} label="Saqlash" button="btn btn-main" className="form">
          <label className="field"><span>Do‘kon nomi</span><input name="shop_name" defaultValue={s.shop_name} maxLength={60} /></label>
          <label className="field"><span>Telefon</span><input name="phone" type="tel" defaultValue={phoneView(s.phone)} placeholder="90 123 45 67" /></label>
          <label className="field"><span>Telegram username</span><input name="tg_username" defaultValue={s.tg_username && `@${s.tg_username}`} placeholder="@dokon_nomi" /><small>Xaridor buyurtmadan keyin shu chatni ochadi. Bot emas, o‘zingizning akkauntingiz.</small></label>
          <label className="field"><span>Ish vaqti</span><input name="work_hours" defaultValue={s.work_hours} placeholder="Har kuni 9:00 dan 19:00 gacha" /></label>
          <label className="field span-all"><span>Manzil</span><input name="address" defaultValue={s.address} /></label>
          <label className="field span-all"><span>Yetkazib berish haqida</span><textarea name="delivery_info" rows={2} defaultValue={s.delivery_info} /></label>
          <label className="field span-all"><span>To‘lov va qaytarish shartlari</span><textarea name="terms" rows={9} defaultValue={s.terms} /></label>
          <label className="field span-all"><span>Sayt tepasidagi e’lon</span><input name="banner" maxLength={140} defaultValue={s.banner} placeholder="Masalan: 1-yanvar kuni ishlamaymiz" /><small>Bo‘sh qolsa, hech narsa chiqmaydi. Chegirma e’loni o‘zi alohida ko‘rinadi.</small></label>
          <details className="span-all">
            <summary>Ruscha matnlar</summary>
            <p><small>Bo‘sh qolgan joyda sayt tayyor tarjimani, u ham bo‘lmasa o‘zbekchasini ko‘rsatadi.</small></p>
            <div className="stack">
              <label className="field"><span>E’lon</span><input name="banner_ru" maxLength={140} defaultValue={s.banner_ru} /></label>
              <label className="field"><span>Ish vaqti</span><input name="work_hours_ru" defaultValue={s.work_hours_ru} placeholder="Каждый день с 9:00 до 19:00" /></label>
              <label className="field"><span>Manzil</span><input name="address_ru" defaultValue={s.address_ru} /></label>
              <label className="field"><span>Yetkazib berish haqida</span><textarea name="delivery_info_ru" rows={2} defaultValue={s.delivery_info_ru} /></label>
              <label className="field"><span>To‘lov va qaytarish shartlari</span><textarea name="terms_ru" rows={9} defaultValue={s.terms_ru} /></label>
            </div>
          </details>
        </ActionForm>
      </section>

      <section className="panel glass">
        <h2>Telegram bot</h2>
        {!token && (
          <ol className="howto">
            <li>Telegramda @BotFather ni oching, /newbot deb yozing va botga nom bering.</li>
            <li>U bergan tokenni sayt papkasidagi .env.local faylida TELEGRAM_BOT_TOKEN= dan keyin qo‘ying.</li>
            <li>Saytni qayta ishga tushiring va shu sahifaga qayting.</li>
          </ol>
        )}
        {token && s.tg_chat_id && (
          <>
            <p>Buyurtmalar shu chatga keladi: <strong>{s.tg_chat_name || s.tg_chat_id}</strong></p>
            {bot.ok ? <p>Tugmalar ishlayapti. Telegramda buyurtma holatini o‘zgartirsangiz, saytda ham o‘zgaradi.</p> : <p className="warn">Bot hozir Telegramga ulanmagan{bot.error && `: ${bot.error}`}. O‘zi qayta urinyapti.</p>}
            <p>Yangi oprava qo‘shish uchun botga rasmini yuboring. Narx va qoldiqni botdagi “Tovarlar” bo‘limida o‘zgartirasiz.</p>
            <ActionForm action={saveDaily} label="Saqlash" className="daily">
              <label className="check"><input type="checkbox" name="daily" defaultChecked={s.tg_daily === '1'} />Har kuni soat 20:00 dan keyin kun yakunini yuborsin</label>
            </ActionForm>
            <ActionForm action={testBot} label="Sinov xabari yuborish" />
            {!look && <p><a href="/admin/sozlamalar?chat=1">Boshqa chatni tanlash</a></p>}
          </>
        )}
        {found && (
          <>
            <p>Botingizga Telegramda /start yozing, keyin bu sahifani yangilang va ro‘yxatdan o‘zingizni tanlang.</p>
            {!bot.ok && bot.error && <p className="error">Telegram javobi: {bot.error}</p>}
            {found.map((c) => (
              <ActionForm key={c.id} action={connectChat} label={`${c.name} ni ulash`}>
                <input type="hidden" name="chat_id" value={c.id} /><input type="hidden" name="chat_name" value={c.name} />
              </ActionForm>
            ))}
          </>
        )}
      </section>

      <section className="panel glass">
        <h2>Himoya</h2>
        <p>{token && s.tg_chat_id ? 'Kirishda paroldan keyin Telegramingizga kelgan kod ham so‘raladi: parolni bilgan begona kira olmaydi.' : 'Telegram bot ulansa, kirishda paroldan keyin Telegramga kelgan kod ham so‘raladi.'}</p>
        <ul className="devices">{devices.map((d, i) => <li key={i}><strong>{d.agent}</strong><span>{d.me ? 'shu qurilma' : `oxirgi marta ${dateView(new Date(d.seen).toISOString())}`}</span></li>)}</ul>
        {devices.length > 1 && <ActionForm action={logoutOthers} label="Boshqa qurilmalardan chiqarish" confirm="Shu qurilmadan boshqa hammasi chiqarilsinmi?" />}
        <h3>Parol</h3>
        {!s.admin_hash && <p className="warn">Hali boshlang‘ich parol ishlayapti. Uni almashtiring.</p>}
        <ActionForm action={changePassword} label="Parolni almashtirish" className="form">
          <label className="field"><span>Hozirgi parol</span><input type="password" name="current" autoComplete="current-password" /></label>
          <label className="field"><span>Yangi parol, kamida 10 ta belgi</span><input type="password" name="next" autoComplete="new-password" /></label>
        </ActionForm>
      </section>

      <section className="panel glass">
        <h2>Zaxira nusxa</h2>
        {copy.error ? <p className="error">Oxirgi nusxa olinmadi: {copy.error}</p> : copy.last ? <p>Oxirgi nusxa: <strong>{copy.last.day.split('-').reverse().join('.')} {copy.last.time.slice(0, 2)}:{copy.last.time.slice(2)}</strong>. Hammasi bo‘lib {copy.count} ta nusxa bor.</p> : <p>Birinchi nusxa bir daqiqa ichida olinadi.</p>}
        <p>Biror narsa o‘zgarsa, 15 daqiqa ichida yangi nusxa olinadi va tekshiriladi. Baza buzilib qolsa, sayt oxirgi butun nusxadan o‘zi tiklanadi.</p>
        <p>{copy.second ? <>Ikkinchi nusxa sayt papkasidan tashqarida turadi: <span className="path">{copy.second}</span></> : 'Ikkinchi joy ko‘rsatilmagan. .env.local fayliga BACKUP_DIR= deb papka manzilini yozing.'}</p>
        <div className="submit"><ActionForm action={backupNow} label="Hozir nusxa olish" /><a className="btn" href="/admin/zaxira" download>Kompyuterga yuklab olish</a></div>
        {token && s.tg_chat_id && (
          <ActionForm action={saveBackup} label="Saqlash" className="daily">
            <label className="check"><input type="checkbox" name="cloud" defaultChecked={s.tg_backup === '1'} />Har kuni bitta nusxa Telegramimga ham kelsin</label>
            <small>Kompyuter diski butunlay buzilsa ham baza Telegramda qoladi. Nusxada mijozlarning telefoni va retsepti bor, rasmlar esa yo‘q.</small>
          </ActionForm>
        )}
      </section>
    </>
  )
}
