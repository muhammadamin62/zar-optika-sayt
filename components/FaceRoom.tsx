'use client'
import { useEffect, useRef, useState } from 'react'
import { FACES } from '@/lib/const.ts'
import { EDGE, faceShape, look, type Measure, type Pose } from '@/lib/yuz-shakl.ts'
import { SoftLink } from './SoftLink.tsx'
import { useT } from './Til.tsx'

type Answer = { id: number; faces: number; marks: Float32Array | null; error?: string }
type Step = 'kutish' | 'kamera' | 'rasm' | 'xato' | 'natija'
type Result = { shape: string; near: string | null; mirror: boolean }

const W = 480, H = 600 // o'lchanadigan kadr
const NEED = 18 // shuncha yaxshi kadr yig'iladi
const FOCAL = 0.72 // telefon old kamerasi: fokus / rasmning uzun tomoni

/** Kamera nega ochilmaganini odam tushunadigan qilib aytadi. */
function cameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError') return 'Kameraga ruxsat berilmadi. Brauzer sozlamasida ruxsat bering yoki rasmingizni tanlang.'
  if (name === 'NotReadableError') return 'Kamera boshqa dasturda ochiq turibdi. Uni yoping yoki rasmingizni tanlang.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Bu qurilmada kamera topilmadi. Rasmingizni tanlang.'
  return 'Bu yerda kamera ochilmadi. Saytni Chrome yoki Safari’da oching yoki rasmingizni tanlang.'
}
const LOAD_ERROR = 'Yuzni topish dasturi yuklanmadi. Internetni tekshirib, qayta urinib ko‘ring.'

/** Kadr yaramasa, nima qilish kerakligi. Yarasa, null. */
function advice({ x, y, width, yaw, pitch, roll, mouth }: Pose): string | null {
  if (width < 0.34) return 'Biroz yaqinroq keling'
  if (width > 0.64) return 'Biroz uzoqroq turing'
  if (Math.abs(x - 0.5) > 0.13 || Math.abs(y - 0.48) > 0.15) return 'Yuzingizni ovalning o‘rtasiga keltiring'
  if (Math.abs(roll) > 9) return 'Boshingizni tik tuting'
  if (Math.abs(yaw) > 0.16 || pitch < -30 || pitch > 20) return 'Kameraga to‘g‘ri qarang'
  if (mouth > 0.06) return 'Og‘zingizni yoping'
  return null
}

/** Yuzni topuvchi alohida oqim. Bir vaqtda bitta savol beriladi. */
function finder() {
  const worker = new Worker('/yuz/olchov/ishchi.js')
  const wait = new Map<number, { done: (a: Answer) => void; fail: (e: Error) => void }>()
  let n = 0
  const fail = (e: Error) => { wait.forEach((w) => w.fail(e)); wait.clear() }
  worker.onmessage = ({ data }: MessageEvent<Answer>) => { const w = wait.get(data.id); wait.delete(data.id); if (data.error) w?.fail(new Error(data.error)); else w?.done(data) }
  worker.onerror = (e) => fail(new Error(e.message))
  const ask = (image?: ImageBitmap) => new Promise<Answer>((done, no) => { wait.set(++n, { done, fail: no }); worker.postMessage({ id: n, image }, image ? [image] : []) })
  return { ask, stop: () => { worker.terminate(); fail(new Error('yopildi')) } }
}

const edgePath = (marks: Float32Array, to: (x: number, y: number) => [number, number]) => 'M' + EDGE.map((i) => to(marks[i * 3], marks[i * 3 + 1]).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z'

export function FaceRoom({ hrefs, onDone }: { hrefs: Record<string, string>; onDone: () => void }) {
  const t = useT()
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const line = useRef<SVGPathElement>(null)
  const face = useRef<ReturnType<typeof finder> | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const turn = useRef(0) // eng oxirgi boshlangan ish: kechikkan javob ekranni buzmaydi
  const [step, setStep] = useState<Step>('kutish')
  const [say, setSay] = useState('Kameraga ruxsat bering')
  const [full, setFull] = useState(0)
  const [result, setResult] = useState<Result | null>(null)

  const free = () => { stream.current?.getTracks().forEach((x) => x.stop()); stream.current = null }
  const begin = (s: Step, text: string) => { free(); setStep(s); setSay(text); setFull(0); setResult(null); line.current?.setAttribute('d', ''); return ++turn.current }
  const fail = (text: string) => { free(); setStep('xato'); setSay(text) }
  const finish = (list: Measure[], mirror: boolean) => { free(); setResult({ ...faceShape(list), mirror }); setStep('natija') }

  async function camera() {
    const my = begin('kutish', 'Kameraga ruxsat bering')
    const mine = () => my === turn.current
    const f = (face.current ??= finder())
    const ready = f.ask().then(() => true, () => false) // ruxsat so'ralayotganda yuklanib turadi
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } })
      if (!mine()) return s.getTracks().forEach((x) => x.stop())
      stream.current = s
      const v = video.current!
      v.srcObject = s
      await v.play()
    } catch (e) { if (mine()) fail(cameraError(e)); return }
    if (!mine()) return
    setStep('kamera'); setSay('Tayyorlanmoqda…')
    if (!(await ready)) { if (mine()) { face.current?.stop(); face.current = null; fail(LOAD_ERROR) } return }
    const c = canvas.current!, pen = c.getContext('2d')!, good: Measure[] = []
    let same = 0, last = ''
    c.width = W; c.height = H
    while (mine()) {
      const v = video.current!, [vw, vh] = [v.videoWidth, v.videoHeight]
      if (!vw || document.hidden) { await new Promise((r) => setTimeout(r, 200)); continue }
      const k = Math.max(W / vw, H / vh) // ekranda ko'ringan qismning o'zi o'lchanadi
      pen.drawImage(v, (W - vw * k) / 2, (H - vh * k) / 2, vw * k, vh * k)
      let a: Answer
      try { a = await f.ask(await createImageBitmap(c)) } catch { if (mine()) fail(LOAD_ERROR); return }
      if (!mine()) return
      const seen = a.marks && look(a.marks, W, H, FOCAL * Math.max(vw, vh) * k)
      const tip = a.faces > 1 ? 'Kadrda faqat bitta odam bo‘lsin' : !seen ? 'Yuzingizni ovalga joylang' : advice(seen.pose)
      const next = tip ?? 'Qimirlamay turing'
      same = next === last ? same + 1 : 0; last = next
      if (same > 1) setSay(next) // yozuv har kadrda almashib turmaydi
      if (!tip && seen) { good.push(seen.m); setFull(good.length / NEED) }
      if (good.length >= NEED) {
        line.current?.setAttribute('d', edgePath(a.marks!, (x, y) => [x * 100, y * 125]))
        return finish(good, true)
      }
      await new Promise((r) => setTimeout(r, 40))
    }
  }

  async function photo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const my = begin('rasm', 'Yuzingiz topilmoqda…'), url = URL.createObjectURL(file), img = new Image()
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
      const a = await (face.current ??= finder()).ask(await createImageBitmap(all))
      if (!mine()) return
      if (!a.marks) return fail('Rasmda yuz topilmadi. To‘g‘riga qarab tushgan rasm tanlang.')
      if (a.faces > 1) return fail('Rasmda faqat o‘zingiz bo‘lgan suratni tanlang.')
      const { m, pose } = look(a.marks, w, h, null)
      if (Math.abs(pose.yaw) > 0.24 || pose.pitch < -34 || pose.pitch > 26) return fail('Bu rasmda yuz yonga qaragan. To‘g‘riga qarab tushgan rasm tanlang.')
      // Yuz atrofi kadrga sig'diriladi.
      const size = (pose.width * w) / 0.48, [x0, y0] = [pose.x * w - size / 2, pose.y * h - size * 0.625], c = canvas.current!
      c.width = W; c.height = H
      c.getContext('2d')!.drawImage(all, (-x0 * W) / size, (-y0 * W) / size, (w * W) / size, (h * W) / size)
      line.current?.setAttribute('d', edgePath(a.marks, (x, y) => [((x * w - x0) / size) * 100, ((y * h - y0) / size) * 100]))
      finish([m], false)
    } catch { if (mine()) { face.current?.stop(); face.current = null; fail(LOAD_ERROR) } } finally { URL.revokeObjectURL(url) }
  }

  useEffect(() => {
    camera()
    return () => { turn.current++; free(); face.current?.stop(); face.current = null }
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
        {step !== 'natija' && <p className="scan-say" role="status">{t(say)}</p>}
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
