import { redirect } from 'next/navigation'
import { ActionForm } from '@/components/ActionForm.tsx'
import { isAdmin, unsafePlace, waitingCode } from '@/lib/auth.ts'
import { login, restartLogin, sendCode } from '../actions.ts'

export default async function Login({ searchParams }: { searchParams: Promise<{ eskirdi?: string }> }) {
  if (await isAdmin()) redirect('/admin')
  const step = await waitingCode()
  const old = !step && (await searchParams).eskirdi
  return (
    <main className="login glass">
      <h1>{step ? 'Kodni kiriting' : 'Admin panel'}</h1>
      {(await unsafePlace()) ? (
        <p className="warn">Bu manzilda parol yo‘lda o‘g‘irlanishi mumkin, shuning uchun kirish yopiq. Saytni https manzilda yoki shu kompyuterning o‘zida localhost orqali oching.</p>
      ) : step ? (
        <>
          <p>{step.sent ? 'Telegramingizga 6 xonali kod yubordik. U 5 daqiqa ishlaydi.' : 'Telegramga kod bormadi, internet yo‘qqa o‘xshaydi. Sayt turgan kompyuterda npm run kod buyrug‘ini yozing va chiqqan kodni shu yerga kiriting.'}</p>
          <ActionForm key="kod" action={sendCode} label="Kirish" button="btn btn-main">
            <label className="field"><span>Kod</span><input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={9} required autoFocus className="code" /></label>
          </ActionForm>
          <form action={restartLogin}><button className="link">Boshidan boshlash</button></form>
        </>
      ) : (
        <>
          {old && <p className="warn">Kod eskirdi yoki ko‘p marta noto‘g‘ri yozildi. Parolni qaytadan kiriting, yangi kod keladi.</p>}
          <ActionForm key="parol" action={login} label="Davom etish" button="btn btn-main">
            <label className="field"><span>Parol</span><input type="password" name="password" autoComplete="current-password" maxLength={200} required autoFocus /></label>
          </ActionForm>
        </>
      )}
    </main>
  )
}
