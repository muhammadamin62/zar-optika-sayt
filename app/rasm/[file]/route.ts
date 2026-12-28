import { FRAME_DIR } from '@/lib/db.ts'
import { serveImage } from '@/lib/images.ts'

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  return serveImage(FRAME_DIR, (await params).file, 'public, max-age=31536000, immutable')
}
