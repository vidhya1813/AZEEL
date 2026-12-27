import type { Metadata } from 'next';
import { PasswordForm } from '@/components/shop/AuthForm';
import { PageHead } from '@/components/ui';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false } };
export default function Page() { return <><PageHead title="Reset your password"><p>We will email you a link to choose a new one.</p></PageHead><div className="shell pb-28"><div className="max-w-[27rem]"><PasswordForm step="ask" /></div></div></>; }
