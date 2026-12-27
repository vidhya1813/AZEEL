import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/shop/AuthForm';
import { Notice, PageHead } from '@/components/ui';
import { getUser, safeNext } from '@/lib/auth';

export const metadata: Metadata = { title: 'Create your account' };
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; notice?: string }> }) {
  const { next, notice } = await searchParams;
  if (await getUser()) redirect(safeNext(next));
  return <><PageHead title="Create your account"><p>Keep your wishlist, request test rides and follow a booking from order to delivery.</p></PageHead><div className="shell pb-28"><div className="max-w-[27rem]">{notice === 'link' && <div className="mb-6"><Notice><p>That link has expired or was already used. Sign in, or create the account again to get a new one.</p></Notice></div>}<AuthForm mode="up" next={next ? safeNext(next) : ''} /></div></div></>;
}
