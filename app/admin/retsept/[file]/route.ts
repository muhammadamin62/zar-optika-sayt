import { isAdmin } from '@/lib/auth.ts'
import { RX_DIR } from '@/lib/db.ts'
import { serveImage } from '@/lib/images.ts'

// Retsept shaxsiy ma'lumot: faqat admin ko'radi.
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  if (!(await isAdmin())) return new Response('Topilmadi', { status: 404 })
  return serveImage(RX_DIR, (await params).file, 'private, no-store')
}
