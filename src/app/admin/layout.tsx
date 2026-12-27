import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';
import { requireAdmin } from '@/lib/auth';

export const metadata: Metadata = { title: { default: 'Admin', template: '%s | AZEEL admin' }, robots: { index: false } };
export const dynamic = 'force-dynamic';
export default async function Layout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <div className="shell grid grid-cols-1 gap-x-10 gap-y-6 pt-[calc(var(--head)+2rem)] pb-24 lg:grid-cols-[13rem_minmax(0,1fr)]"><div className="lg:sticky lg:top-[calc(var(--head)+2rem)] lg:self-start"><AdminNav /></div><div className="min-w-0">{children}</div></div>;
}
