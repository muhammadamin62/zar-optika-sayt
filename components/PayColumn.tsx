'use client'
import { payState, prepay, PREPAY } from '@/lib/const.ts'
import { useT } from './Til.tsx'

type Props = { total: number; paid: number; confirmed: boolean; payments: { id: number; amount: number; created_at: string }[] }

/** Buyurtma sahifasidagi ikkinchi ustun: qancha to'landi va qancha qoldi. Botda "tushdi" bosilsa, shu yerda ham o'zgaradi. */
export function PayColumn({ total, paid, confirmed, payments }: Props) {
  const t = useT()
  const p = payState(total, paid)
  return (
    <section className="pay" data-pay={p.key}>
      <h2>{t('To‘lov')}</h2>
      <p className="pay-label">{t(p.text, { n: p.percent })}</p>
      <div className="pay-bar" role="img" aria-label={t('{jami} dan {sum} to‘langan', { jami: t.money(total), sum: t.money(paid) })}><i style={{ transform: `scaleX(${p.percent / 100})` }} /></div>
      <div className="pay-ends" aria-hidden="true"><span>{PREPAY}%</span><span>{t('To‘liq')}</span></div>
      <dl>
        <div><dt>{t('Jami')}</dt><dd>{t.money(total)}</dd></div>
        {payments.map((x) => <div key={x.id}><dt>{t(x.amount < 0 ? 'Qaytarildi' : 'To‘landi')} <small>{t.date(x.created_at)}</small></dt><dd>{t.money(Math.abs(x.amount))}</dd></div>)}
        {p.key === 'yoq' && <div><dt>{t('Oldindan to‘lov')}, {PREPAY}%</dt><dd>{t.money(prepay(total))}</dd></div>}
        {p.key === 'qisman' && <div className="pay-left"><dt>{t('Qoldi')}</dt><dd>{t.money(p.left)}</dd></div>}
      </dl>
      {p.key === 'yoq' && <p className="fine">{t(confirmed ? 'Yarmini yoki hammasini birdan to‘lashingiz mumkin.' : 'Hozir to‘lamaysiz: avval qo‘ng‘iroqda tasdiqlaymiz. Keyin yarmini yoki hammasini to‘laysiz.')}</p>}
      {p.key === 'qisman' && <p className="fine">{t('Qolganini ko‘zoynakni olayotganda to‘laysiz.')}</p>}
    </section>
  )
}
