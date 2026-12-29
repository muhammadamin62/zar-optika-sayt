// Yuzni topuvchi dasturni yuklaydi. Avval alohida oqimda, u yerda ishlamasa (eski iPhone) sahifaning o'zida ishga tushadi.
export type Answer = { faces: number; marks: Float32Array | null }
export type Finder = { ask: (c?: HTMLCanvasElement) => Promise<Answer>; stop: () => void }
type Find = (image?: HTMLCanvasElement) => Promise<Answer>

const DIR = '/yuz/olchov-2/'
const FILES: [string, number][] = [['vision_wasm_internal.wasm', 9_574_032], ['yuz.task', 3_758_596]]

/** Katta fayllarni oldindan yuklab, foizini aytadi. Keyin dastur ularni brauzer xotirasidan oladi. */
async function download(tell: (percent: number) => void) {
  const total = FILES.reduce((n, [, size]) => n + size, 0)
  let got = 0
  await Promise.all(FILES.map(async ([name]) => {
    const r = await fetch(DIR + name)
    if (!r.ok) throw new Error(`${name}: ${r.status}`)
    if (!r.body) return void (await r.arrayBuffer())
    for (const reader = r.body.getReader(); ;) {
      const { done, value } = await reader.read()
      if (done) return
      got += value.length
      tell(Math.min(99, Math.round((got / total) * 100)))
    }
  }))
}

function inWorker(): Finder {
  const worker = new Worker(DIR + 'ishchi.js')
  const wait = new Map<number, { done: (a: Answer) => void; fail: (e: Error) => void }>()
  let n = 0
  const fail = (e: Error) => { wait.forEach((w) => w.fail(e)); wait.clear() }
  worker.onmessage = ({ data }: MessageEvent<Answer & { id: number; error?: string }>) => {
    const w = wait.get(data.id)
    wait.delete(data.id)
    if (data.error) w?.fail(new Error(data.error))
    else w?.done(data)
  }
  worker.onerror = (e) => fail(new Error(e.message || 'ishchi oqim ochilmadi'))
  return {
    ask: async (c) => {
      const image = c && (await createImageBitmap(c))
      return new Promise<Answer>((done, no) => { wait.set(++n, { done, fail: no }); worker.postMessage({ id: n, image }, image ? [image] : []) })
    },
    stop: () => { worker.terminate(); fail(new Error('yopildi')) },
  }
}

const script = (name: string) =>
  new Promise<void>((done, fail) => {
    const s = document.createElement('script')
    s.src = DIR + name
    s.onload = () => done()
    s.onerror = () => fail(new Error(name))
    document.head.append(s)
  })
let here: Promise<Find> | null = null
/** Sahifada bir marta yuklanadi va qayta ochilganda shu ishlatiladi. */
async function inPage(): Promise<Finder> {
  here ??= script('kutubxona.js').then(() => script('topuvchi.js')).then(() => (window as unknown as { yuzTopuvchi: (base: string) => Find }).yuzTopuvchi(new URL(DIR, location.href).href))
  const find = await here.catch((e) => { here = null; throw e })
  return { ask: (c) => find(c), stop: () => {} }
}

export async function openFinder(tell: (percent: number) => void): Promise<Finder> {
  await download(tell).catch(() => download(tell)) // aloqa bir uzilsa, yana urinib ko'radi
  let f: Finder | null = null
  try {
    f = inWorker()
    await f.ask()
    return f
  } catch (e) {
    console.warn('Yuz: alohida oqim ishlamadi, sahifada davom etadi.', String(e))
    f?.stop()
  }
  f = await inPage()
  await f.ask()
  return f
}
