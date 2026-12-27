import type { MetadataRoute } from 'next';
import { getDealers, getMotorcycles } from '@/lib/data/catalogue';
import { env } from '@/lib/env';

export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [bikes, dealers] = await Promise.all([getMotorcycles(), getDealers()]);
  const towns = [...new Set(dealers.filter((d) => d.type === 'sales').map((d) => d.city))];
  return [
    ...['', '/motorcycles', '/showroom', '/compare', '/tamil-nadu', '/test-ride', '/sources', '/privacy'].map((p) => ({ url: env.siteUrl + p })),
    ...bikes.map((b) => ({ url: `${env.siteUrl}/motorcycles/${b.slug}`, lastModified: b.priceCapturedAt })),
    ...towns.map((t) => ({ url: `${env.siteUrl}/tamil-nadu?city=${encodeURIComponent(t)}` })),
  ];
}
