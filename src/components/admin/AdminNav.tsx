'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@/lib/format';

const ITEMS = [['/admin', 'Today'], ['/admin/orders', 'Orders'], ['/admin/requests', 'Test rides and questions'], ['/admin/stock', 'Stock'], ['/admin/motorcycles', 'Motorcycles and prices'], ['/admin/dealers', 'Showrooms'], ['/admin/customers', 'Customers'], ['/admin/settings', 'Settings'], ['/admin/activity', 'Activity']] as const;
export function AdminNav() {
  const path = usePathname();
  return <nav aria-label="Admin"><ul className="no-bar flex gap-1 overflow-x-auto lg:grid">{ITEMS.map(([href, label]) => { const here = href === '/admin' ? path === href : path.startsWith(href); return <li key={href}><Link href={href} aria-current={here ? 'page' : undefined} className={cx('plate block whitespace-nowrap rounded-[3px] px-3.5 py-2.5 text-[1.15rem]', here ? 'bg-ink text-paper-light' : 'hover:bg-ink/10')}>{label}</Link></li>; })}</ul></nav>;
}
