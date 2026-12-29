// Yuz nuqtalarini topadi. Alohida oqimda ham, sahifaning o'zida ham ishlaydi. Rasm shu qurilmada qoladi.
// kutubxona.js (o'rami o'zimizniki), vision_wasm_internal.*: @mediapipe/tasks-vision 0.10.21 (Apache-2.0). yuz.task: MediaPipe Face Landmarker.
self.yuzTopuvchi = (base) => {
  const at = (name) => new URL(name, base).href
  // Kutubxona iPhone'dagi Chrome va eski Safari'ni o'zi noto'g'ri taniydi, shuning uchun chizish joyini tayyor beramiz.
  const inWindow = typeof document !== 'undefined'
  const canvas = inWindow ? document.createElement('canvas') : new OffscreenCanvas(1, 1)
  if (!inWindow && !new OffscreenCanvas(1, 1).getContext('webgl2')) throw new Error('webgl2 yo‘q')
  let ready = null
  const load = () => (ready ??= self.yuzKutubxona.FaceLandmarker.createFromOptions(
    { wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') },
    { baseOptions: { modelAssetPath: at('yuz.task'), delegate: 'CPU' }, canvas, runningMode: 'IMAGE', numFaces: 2 },
  ))
  return async (image) => {
    const finder = await load()
    if (!image) return { faces: 0, marks: null }
    const { faceLandmarks } = finder.detect(image)
    const marks = faceLandmarks[0]
    return { faces: faceLandmarks.length, marks: marks ? new Float32Array(marks.flatMap((m) => [m.x, m.y, m.z])) : null }
  }
}
