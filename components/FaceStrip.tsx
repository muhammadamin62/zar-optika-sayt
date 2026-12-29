import { SoftLink } from './SoftLink.tsx'
import { FACES } from '@/lib/const.ts'
import { getT } from '@/lib/til-server.ts'
import { FaceScan } from './FaceScan.tsx'
import { Glider } from './Glider.tsx'

/** hint: odam oynaga qarab o'zini topsin. line: rasmdagi yuzning chizig'i (100 × 120). */
const LOOKS: Record<string, { hint: string; line: string }> = {
  oval: {
    hint: 'Yonoqlar biroz keng, iyak yumshoq',
    line: 'M49.5 38.1C54.3 38.1 59.8 38.4 63.9 39.5C68.0 40.7 71.6 42.7 74.0 45.2C76.3 47.6 77.3 51.0 78.1 54.5C78.8 57.9 78.7 62.1 78.4 66.1C78.1 70.1 77.3 74.4 76.3 78.4C75.2 82.4 73.6 86.6 71.8 89.9C70.0 93.1 67.7 95.6 65.4 97.8C63.2 99.9 61.0 101.4 58.5 102.5C55.9 103.6 52.9 104.4 50.1 104.4C47.4 104.4 44.4 103.7 41.9 102.6C39.4 101.5 37.2 100.0 35.0 97.9C32.8 95.9 30.4 93.3 28.6 90.1C26.7 86.9 25.2 82.7 24.0 78.7C22.9 74.8 22.1 70.4 21.8 66.5C21.4 62.5 21.2 58.4 21.8 55.0C22.4 51.5 23.3 48.2 25.6 45.6C27.8 43.1 31.3 41.1 35.3 39.9C39.3 38.6 44.8 38.2 49.5 38.1Z',
  },
  dumaloq: {
    hint: 'Eni va bo‘yi deyarli teng, yonoqlar to‘la',
    line: 'M50.3 38.0C55.3 38.0 60.9 38.4 65.2 39.8C69.4 41.2 73.3 43.4 75.9 46.2C78.5 49.0 79.7 52.7 80.7 56.5C81.6 60.3 81.7 64.7 81.5 68.9C81.3 73.2 80.7 77.8 79.6 81.8C78.4 85.9 76.6 90.1 74.5 93.2C72.4 96.2 69.6 98.4 67.0 100.2C64.4 102.0 61.9 103.2 59.1 104.1C56.3 105.0 53.1 105.5 50.2 105.5C47.2 105.4 44.1 104.9 41.3 104.0C38.5 103.1 36.0 101.9 33.5 100.1C30.9 98.3 28.1 96.2 26.0 93.2C23.9 90.2 22.2 86.0 21.0 81.9C19.9 77.9 19.4 73.3 19.2 69.1C19.1 64.9 19.1 60.5 20.0 56.7C20.9 52.9 22.2 49.2 24.8 46.4C27.4 43.6 31.3 41.2 35.5 39.8C39.8 38.4 45.4 38.0 50.3 38.0Z',
  },
  kvadrat: {
    hint: 'Peshona va jag‘ bir xil keng',
    line: 'M50.4 40.4C54.9 40.4 60.0 40.8 63.8 42.0C67.7 43.3 71.2 45.3 73.6 47.8C75.9 50.3 77.1 53.7 78.0 57.2C79.0 60.8 79.1 65.0 79.2 69.2C79.2 73.3 79.0 77.9 78.1 81.9C77.3 86.0 76.0 90.4 74.2 93.5C72.4 96.7 69.8 99.1 67.3 101.0C64.9 103.0 62.4 104.3 59.5 105.2C56.7 106.1 53.4 106.7 50.4 106.7C47.3 106.7 44.1 106.1 41.3 105.2C38.5 104.3 36.0 103.0 33.6 101.1C31.1 99.2 28.4 96.9 26.5 93.7C24.7 90.6 23.2 86.2 22.3 82.2C21.4 78.1 21.2 73.5 21.2 69.4C21.2 65.3 21.5 61.0 22.4 57.4C23.4 53.8 24.6 50.5 27.1 47.9C29.5 45.3 33.0 43.3 36.9 42.1C40.8 40.8 45.9 40.4 50.4 40.4Z',
  },
  yurak: {
    hint: 'Peshona keng, iyak ingichka',
    line: 'M50.1 37.5C55.1 37.5 60.8 37.8 65.0 39.0C69.2 40.1 72.9 42.0 75.3 44.4C77.7 46.8 78.7 50.0 79.3 53.4C80.0 56.8 79.7 60.8 79.3 64.8C78.8 68.7 77.9 73.1 76.6 77.1C75.3 81.1 73.5 85.4 71.6 88.7C69.6 92.1 67.2 94.8 65.0 97.1C62.8 99.4 60.7 101.2 58.2 102.5C55.7 103.7 52.8 104.6 50.1 104.6C47.4 104.6 44.5 103.6 42.1 102.4C39.6 101.1 37.6 99.2 35.4 96.9C33.2 94.6 30.8 91.9 28.8 88.5C26.9 85.2 25.0 80.9 23.7 76.9C22.4 72.9 21.6 68.6 21.1 64.7C20.7 60.7 20.4 56.8 21.0 53.4C21.7 50.0 22.7 46.8 25.1 44.4C27.4 42.0 31.0 40.1 35.2 39.0C39.4 37.8 45.1 37.5 50.1 37.5Z',
  },
  uzun: {
    hint: 'Bo‘yi enidan ancha uzun',
    line: 'M49.8 40.0C54.4 40.0 59.5 40.3 63.4 41.5C67.3 42.6 70.8 44.4 73.2 47.0C75.5 49.5 76.9 53.0 77.8 56.8C78.6 60.5 78.7 65.2 78.5 69.7C78.3 74.2 77.5 79.2 76.4 83.8C75.3 88.4 73.5 93.5 71.7 97.4C69.9 101.4 67.8 104.7 65.7 107.5C63.5 110.2 61.5 112.4 58.9 113.9C56.3 115.3 53.1 116.2 50.2 116.2C47.3 116.1 44.1 115.2 41.5 113.7C38.9 112.2 36.8 110.0 34.7 107.3C32.5 104.5 30.4 101.2 28.6 97.2C26.9 93.3 25.2 88.3 24.0 83.7C22.9 79.1 22.1 74.2 21.9 69.7C21.6 65.3 21.5 60.7 22.3 56.9C23.1 53.2 24.3 49.7 26.7 47.2C29.0 44.6 32.4 42.7 36.3 41.6C40.1 40.4 45.3 40.0 49.8 40.0Z',
  },
}

/** Yuz shakli bosilsa, o'sha yuzga ko'zoynak taqiladi va katalogda shu yuzga mos opravalar qoladi. */
export async function FaceStrip({ value, href, children }: { value?: string; href: (face: string) => string; children?: React.ReactNode }) {
  const t = await getT()
  return (
    <div className="faces glass">
      <div className="faces-head">
        <div>
          <h2>{t('Yuzingiz qaysi biriga o‘xshaydi?')}</h2>
          <p>{t('Sochingizni yig‘ib, oynaga to‘g‘ri qarang va o‘xshaganini bosing. Sizga yarashadigan opravalar qoladi.')}</p>
        </div>
        <FaceScan hrefs={Object.fromEntries(Object.keys(FACES).map((k) => [k, value === k ? '#royxat' : href(k)]))} />
      </div>
      <div className="face-row" role="group" aria-label={t('Yuz shakli')}>
        <Glider at={value ?? ''} />
        {Object.entries(FACES).map(([k, f]) => (
          <SoftLink key={k} href={href(k)} className="face" aria-current={value === k ? 'true' : undefined}>
            <span className="face-pic">
              <img src={`/yuz/${k}.webp`} alt="" width="480" height="576" loading="lazy" />
              <img src={`/yuz/${k}-taqilgan.webp`} alt="" width="480" height="576" loading="lazy" className="face-glasses" />
              <svg viewBox="0 0 100 120" aria-hidden="true"><path d={LOOKS[k].line} pathLength="1" /></svg>
            </span>
            <strong>{t(f.label).replace(/ yuz$| лицо$/, '')}</strong>
            <small>{t(LOOKS[k].hint)}</small>
          </SoftLink>
        ))}
      </div>
      {children}
    </div>
  )
}
