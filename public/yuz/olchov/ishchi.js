// Yuzni topish alohida oqimda ishlaydi: sahifa qotmaydi. Rasm shu qurilmada o'lchanadi va o'chiriladi, hech qayerga yuborilmaydi
// (next.config.ts dagi qoida bu faylga begona manzilga ulanishni taqiqlaydi).
// kutubxona.js, vision_wasm_internal.*: @mediapipe/tasks-vision 0.10.21 (Apache-2.0). yuz.task: MediaPipe Face Landmarker.
self.exports = {}
importScripts('kutubxona.js')

{ // qavs: kutubxonadagi qisqa nomlar bilan to'qnashmaslik uchun
const at = (name) => new URL(name, self.location.href).href
let ready = null
const load = () => (ready ??= self.exports.FaceLandmarker.createFromOptions(
  { wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') },
  { baseOptions: { modelAssetPath: at('yuz.task'), delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 2 },
))

self.onmessage = async ({ data }) => {
  try {
    const finder = await load()
    if (!data.image) return self.postMessage({ id: data.id, faces: 0, marks: null })
    const { faceLandmarks } = finder.detect(data.image)
    data.image.close()
    const marks = faceLandmarks[0]
    self.postMessage({ id: data.id, faces: faceLandmarks.length, marks: marks ? new Float32Array(marks.flatMap((m) => [m.x, m.y, m.z])) : null })
  } catch (e) {
    ready = null
    self.postMessage({ id: data.id, faces: 0, marks: null, error: String(e) })
  }
}
}
