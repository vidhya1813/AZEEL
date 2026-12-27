import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: ['/admin', '/account', '/cart', '/checkout', '/api/', '/auth/'] }, sitemap: `${env.siteUrl}/sitemap.xml` };
}
