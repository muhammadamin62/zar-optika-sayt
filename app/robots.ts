import type { MetadataRoute } from 'next'
import { publicSite } from '@/lib/telegram.ts'

export default function robots(): MetadataRoute.Robots {
  const site = publicSite()
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/buyurtma', '/savat', '/sevimli'] },
    ...(site && { sitemap: `${site}/sitemap.xml` }),
  }
}
