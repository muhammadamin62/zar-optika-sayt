import { isAdmin } from '@/lib/auth.ts'
import { ownerCopy } from '@/lib/backup.ts'

// Bazaning nusxasi: faqat admin yuklab oladi.
export async function GET() {
  if (!(await isAdmin())) return new Response('Topilmadi', { status: 404 })
  const { name, body } = ownerCopy()
  return new Response(new Uint8Array(body), { headers: { 'Content-Type': 'application/gzip', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' } })
}
