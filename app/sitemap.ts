import type { MetadataRoute } from 'next'
import { all } from '@/lib/db.ts'
import { publicSite } from '@/lib/telegram.ts'

export const dynamic = 'force-dynamic'

export default function sitemap(): MetadataRoute.Sitemap {
  const site = publicSite()
  if (!site) return []
  const frames = all<{ slug: string }>('SELECT slug FROM frames WHERE active = 1 AND sample = 0 ORDER BY id')
  return [{ url: site }, { url: `${site}/shartlar` }, ...frames.map((f) => ({ url: `${site}/oprava/${f.slug}` }))]
}
