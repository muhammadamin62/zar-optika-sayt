'use client'
import { useEffect, useRef, useState } from 'react'
import { FACES } from '@/lib/const.ts'
import { EDGE, faceShape, look, type Measure, type Pose } from '@/lib/yuz-shakl.ts'
import { openFinder, type Answer, type Finder } from '@/lib/yuz-topuvchi.ts'
import { SoftLink } from './SoftLink.tsx'
import { useT } from './Til.tsx'

type Step = 'kutish' | 'kamera' | 'rasm' | 'xato' | 'natija'
type Result = { shape: string; near: string | null; mirror: boolean }

const W = 480, H = 600 // o'lchanadigan kadr
const NEED = 12 // shuncha yaxshi kadr yig'iladi
const FOCAL = 0.72 // telefon old kamerasi: fokus / rasmning uzun tomoni

/** Kamera nega ochilmaganini odam tushunadigan qilib aytadi. */
function cameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError') return 'Kameraga ruxsat berilmadi. Brauzer sozlamasida ruxsat bering yoki rasmingizni tanlang.'
  if (name === 'NotReadableError') return 'Kamera boshqa dasturda ochiq turibdi. Uni yoping yoki rasmingizni tanlang.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Bu qurilmada kamera topilmadi. Rasmingizni tanlang.'
  return 'Bu yerda kamera ochilmadi. Saytni Chrome yoki Safari’da oching yoki rasmingizni tanlang.'
}
const LOADING = 'Tayyorlanmoqda, {n}%'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const LOAD_ERROR = 'Yuzni topish dasturi yuklanmadi. Internetni tekshirib, qayta urinib ko‘ring.'

/** Kadr yaramasa, nima qilish kerakligi. Yarasa, null. easy: odam uzoq urinsa, talab yumshaydi, natija chiqmay qolmaydi. */
function advice({ x, y, width, yaw, pitch, roll, mouth }: Pose, easy: boolean): string | null {
  if (width < (easy ? 0.26 : 0.32)) return 'Biroz yaqinroq keling'
  if (width > (easy ? 0.76 : 0.66)) return 'Biroz uzoqroq turing'
  if (Math.abs(x - 0.5) > (easy ? 0.24 : 0.15) || Math.abs(y - 0.48) > (easy ? 0.26 : 0.18)) return 'Yuzingizni ovalning o‘rtasiga keltiring'
  if (Math.abs(roll) > (easy ? 20 : 12)) return 'Boshingizni tik tuting'
  if (Math.abs(yaw) > (easy ? 0.32 : 0.24) || pitch < -36 || pitch > 28) return 'Kameraga to‘g‘ri qarang'
  if (mouth > (easy ? 0.12 : 0.07)) return 'Og‘zingizni yoping'
  return null
}

const edgePath = (marks: Float32Array, to: (x: number, y: number) => [number, number]) => 'M' + EDGE.map((i) => to(marks[i * 3], marks[i * 3 + 1]).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z'

export function FaceRoom({ hrefs, onDone }: { hrefs: Record<string, string>; onDone: () => void }) {
  const t = useT()
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const line = useRef<SVGPathElement>(null)
  const face = useRef<Promise<Finder> | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const turn = useRef(0) // eng oxirgi boshlangan ish: kechikkan javob ekranni buzmaydi
  const [step, setStep] = useState<Step>('kutish')
  const [say, setSay] = useState('Kameraga ruxsat bering')
  const [percent, setPercent] = useState(0)
  const [full, setFull] = useState(0)
  const [result, setResult] = useState<Result | null>(null)

  /** Dastur bir marta ochiladi. Ochilmasa, keyingi bosishda boshidan yuklanadi. */
  const finder = () => (face.current ??= openFinder(setPercent).catch((e) => { console.error('Yuz:', e); face.current = null; throw e }))
  const free = () => { stream.current?.getTracks().forEach((x) => x.stop()); stream.current = null }
  const begin = (s: Step, text: string) => { free(); setStep(s); setSay(text); setFull(0); setResult(null); line.current?.setAttribute('d', ''); return ++turn.current }
  const fail = (text: string) => { free(); setStep('xato'); setSay(text) }
  const finish = (list: Measure[], mirror: boolean) => { free(); setResult({ ...faceShape(list), mirror }); setStep('natija') }

  async function camera() {
    const my = begin('kutish', 'Kameraga ruxsat bering')
    const mine = () => my === turn.current
    const ready = finder().catch(() => null) // ruxsat so'ralayotganda yuklanib turadi
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } })
      if (!mine()) return s.getTracks().forEach((x) => x.stop())
      stream.current = s
      const v = video.current!
      v.srcObject = s
      void v.play().catch(() => {}) // tasvir kelganini pastda tekshiramiz
    } catch (e) { if (mine()) fail(cameraError(e)); return }
    if (!mine()) return
    setStep('kamera'); setSay(LOADING)
    const f = await ready
    if (!mine()) return
    if (!f) return fail(LOAD_ERROR)
    setSay('Yuzingizni ovalga joylang')
    const c = canvas.current!, pen = c.getContext('2d')!, good: Measure[] = []
    let same = 0, last = '', dark = 0, from = 0, first = 0
    c.width = W; c.height = H
    while (mine()) {
      const v = video.current!, [vw, vh] = [v.videoWidth, v.videoHeight]
      if (document.hidden) { await sleep(200); continue }
      if (!vw) { if (++dark > 40) return fail('Kameradan tasvir kelmadi. Kamerani qayta oching yoki rasmingizni tanlang.'); if (v.paused) void v.play().catch(() => {}); await sleep(200); continue }
      from ||= performance.now()
      const k = Math.max(W / vw, H / vh) // ekranda ko'ringan qismning o'zi o'lchanadi
      pen.drawImage(v, (W - vw * k) / 2, (H - vh * k) / 2, vw * k, vh * k)
      let a: Answer
      try { a = await f.ask(c) } catch (e) { console.error('Yuz:', e); face.current = null; if (mine()) fail(LOAD_ERROR); return }
      if (!mine()) return
      const seen = a.marks && look(a.marks, W, H, FOCAL * Math.max(vw, vh) * k)
      const tip = a.faces > 1 ? 'Kadrda faqat bitta odam bo‘lsin' : !seen ? 'Yuzingizni ovalga joylang' : advice(seen.pose, performance.now() - from > 9000)
      const next = tip ?? 'Qimirlamay turing'
      same = next === last ? same + 1 : 0; last = next
      if (same > 1) setSay(next) // yozuv har kadrda almashib turmaydi
      if (!tip && seen) { good.push(seen.m); first ||= performance.now() }
      // Sekin telefonda kadr kam bo'ladi: 4 ta yaxshi kadr va 3 soniya ham yetadi.
      const ready = Math.max(good.length / NEED, first && Math.min(good.length / 4, (performance.now() - first) / 3000))
      setFull(ready)
      if (!tip && ready >= 1) {
        line.current?.setAttribute('d', edgePath(a.marks!, (x, y) => [x * 100, y * 125]))
        return finish(good, true)
      }
      await sleep(40)
    }
  }

  async function photo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const my = begin('rasm', LOADING), url = URL.createObjectURL(file), img = new Image()
    const mine = () => my === turn.current
    try {
      img.src = url
      await img.decode()
    } catch { if (mine()) fail('Rasm ochilmadi. Boshqa rasm tanlang.'); URL.revokeObjectURL(url); return }
    try {
      const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), [w, h] = [Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)]
      const all = document.createElement('canvas')
      all.width = w; all.height = h
      all.getContext('2d')!.drawImage(img, 0, 0, w, h)
      const a = await (await finder()).ask(all)
      if (!mine()) return
      if (!a.marks) return fail('Rasmda yuz topilmadi. To‘g‘riga qarab tushgan rasm tanlang.')
      if (a.faces > 1) return fail('Rasmda faqat o‘zingiz bo‘lgan suratni tanlang.')
      const { m, pose } = look(a.marks, w, h, null)
      if (Math.abs(pose.yaw) > 0.32 || pose.pitch < -38 || pose.pitch > 30) return fail('Bu rasmda yuz yonga qaragan. To‘g‘riga qarab tushgan rasm tanlang.')
      // Yuz atrofi kadrga sig'diriladi.
      const size = (pose.width * w) / 0.48, [x0, y0] = [pose.x * w - size / 2, pose.y * h - size * 0.625], c = canvas.current!
      c.width = W; c.height = H
      c.getContext('2d')!.drawImage(all, (-x0 * W) / size, (-y0 * W) / size, (w * W) / size, (h * W) / size)
      line.current?.setAttribute('d', edgePath(a.marks, (x, y) => [((x * w - x0) / size) * 100, ((y * h - y0) / size) * 100]))
      finish([m], false)
    } catch (e) { console.error('Yuz:', e); if (mine()) fail(LOAD_ERROR) } finally { URL.revokeObjectURL(url) }
  }

  useEffect(() => {
    camera()
    return () => { turn.current++; free(); void face.current?.then((f) => f.stop(), () => {}); face.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const name = (k: string) => t(FACES[k].label)
  return (
    <div className="stack">
      <div className="scan-stage" data-step={step} data-mirror={(result ? result.mirror : true) || undefined}>
        <video ref={video} muted playsInline aria-hidden="true" />
        <canvas ref={canvas} aria-hidden="true" />
        <svg viewBox="0 0 100 125" aria-hidden="true">
          <ellipse className="scan-guide" cx="50" cy="60" rx="25.5" ry="32" />
          <path className="scan-ring" d="M50 28A25.5 32 0 0 1 50 92A25.5 32 0 0 1 50 28" pathLength="1" style={{ strokeDashoffset: 1 - Math.min(1, full) }} />
          <path ref={line} className="scan-edge" pathLength="1" />
        </svg>
        {step !== 'natija' && <p className="scan-say" role="status">{say === LOADING ? t(LOADING, { n: percent }) : t(say)}</p>}
      </div>
      {result ? (
        <div className="scan-result" role="status">
          <h3>{name(result.shape)}</h3>
          <p>{result.near ? t('{a} shakliga ham yaqin.', { a: name(result.near) }) + ' ' : ''}{t('Bu taxminiy natija. Xohlasangiz, boshqa shaklni o‘zingiz tanlaysiz.')}</p>
          <SoftLink href={hrefs[result.shape]} className="btn btn-main" onClick={onDone}>{t('Mos opravalarni ko‘rish')}</SoftLink>
          <button type="button" className="btn" onClick={camera}>{t('Qayta o‘lchash')}</button>
        </div>
      ) : (
        <>
          <p className="fine">{t('Ko‘zoynakni yeching, sochingizni yig‘ing. Rasmingiz hech qayerga yuborilmaydi va saqlanmaydi.')}</p>
          <div className="scan-more">
            {step === 'xato' && <button type="button" className="btn" onClick={camera}>{t('Kamerani qayta ochish')}</button>}
            <label className="btn">{t('Rasm tanlash')}<input type="file" accept="image/*" className="sr-only" onChange={photo} /></label>
          </div>
        </>
      )}
    </div>
  )
}
