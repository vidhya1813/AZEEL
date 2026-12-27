'use client';
import Link from 'next/link';
import { PageHead } from '@/components/ui';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <><PageHead title="That did not work"><p>Something went wrong on our side. Nothing you entered was sent twice, so it is safe to try again.</p></PageHead><div className="shell pb-28"><div className="flex flex-wrap gap-3"><button type="button" className="btn" onClick={reset}>Try again</button><Link href="/" className="btn btn-line">Go to the front page</Link></div>{error.digest && <p className="hint mt-6">Reference {error.digest}</p>}</div></>;
}
