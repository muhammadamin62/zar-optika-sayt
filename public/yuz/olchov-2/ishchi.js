// Yuzni topish alohida oqimda ishlaydi: sahifa qotmaydi. next.config.ts dagi qoida bu faylga begona manzilga ulanishni taqiqlaydi.
importScripts('kutubxona.js', 'topuvchi.js')
let find = null
self.onmessage = async ({ data }) => {
  try {
    find ??= self.yuzTopuvchi(self.location.href)
    const answer = await find(data.image)
    data.image?.close()
    self.postMessage({ id: data.id, ...answer })
  } catch (e) {
    self.postMessage({ id: data.id, faces: 0, marks: null, error: String(e) })
  }
}
