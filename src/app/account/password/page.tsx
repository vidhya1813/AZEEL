import type { Metadata } from 'next';
import { PasswordForm } from '@/components/shop/AuthForm';
import { PageHead } from '@/components/ui';
import { requireUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Change your password' };
export const dynamic = 'force-dynamic';
export default async function Page() { await requireUser('/account/password'); return <><PageHead title="Change your password" /><div className="shell pb-28"><div className="max-w-[27rem]"><PasswordForm step="set" /></div></div></>; }
