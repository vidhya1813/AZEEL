import Link from 'next/link';
import { PageHead } from '@/components/ui';

export const metadata = { title: 'Page not found' };
export default function NotFound() {
  return <><PageHead title="Wrong turn"><p>There is nothing at this address. It may have moved, or the link may be mistyped.</p></PageHead><div className="shell flex flex-wrap gap-3 pb-28"><Link href="/motorcycles" className="btn">See the motorcycles</Link><Link href="/tamil-nadu" className="btn btn-line">Find a showroom</Link></div></>;
}
