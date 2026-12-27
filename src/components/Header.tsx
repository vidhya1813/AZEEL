'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cx } from '@/lib/format';
import { Wordmark } from './Brand';
import { useGarageReady, useGarageStore } from './garage';
import { Bag, Close, Heart, Menu, Person } from './icons';
import { SoundToggle } from './sound/controls';

const LINKS = [['/motorcycles', 'Motorcycles'], ['/showroom', 'Showroom'], ['/compare', 'Compare'], ['/tamil-nadu', 'Tamil Nadu'], ['/test-ride', 'Test ride']] as const;
/** Pages that open on a dark stage. The bar sits over the picture there, and turns to paper once you scroll past it. */
const DARK = [/^\/$/, /^\/showroom/, /^\/motorcycles\/[^/]+$/];

export function Header({ user }: { user: { firstName: string; admin: boolean } | null }) {
  const path = usePathname();
  const dark = DARK.some((r) => r.test(path));
  const [past, setPast] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const ready = useGarageReady();
  const cart = useGarageStore((s) => s.cart.length), wish = useGarageStore((s) => s.wishlist.length);

  useEffect(() => {
    // Any dark stage that is behind the bar right now keeps it dark.
    const stages = [...document.querySelectorAll('[data-stage]')];
    const read = () => setPast(stages.length ? !stages.some((s) => { const r = s.getBoundingClientRect(); return r.top < 80 && r.bottom >= 80; }) : window.scrollY > 8);
    read();
    window.addEventListener('scroll', read, { passive: true });
    return () => window.removeEventListener('scroll', read);
  }, [path]);
  useEffect(() => menu.current?.close(), [path]);

  const night = dark && !past;
  const icon = 'relative grid size-11 place-items-center rounded-full text-[1.15rem] transition-[background-color,scale] hover:bg-current/10 active:scale-90';
  const Badge = ({ n }: { n: number }) => (ready && n > 0 ? <span className="plate absolute right-0.5 top-0.5 grid min-w-[1.15rem] place-items-center rounded-full bg-gold px-1 text-[0.86rem] leading-[1.15rem] text-night">{n}</span> : null);

  return (
    <>
      <header className={cx('fixed inset-x-0 top-0 z-40 h-[var(--head)] transition-colors duration-300',
        night ? 'night !bg-transparent before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-28 before:bg-linear-to-b before:from-night/95 before:from-40% before:to-transparent' : 'border-b border-ink/25 bg-paper/95 text-ink backdrop-blur-sm')}>
        <div className="shell relative flex h-full items-center justify-between gap-6">
          <Link href="/" aria-label="AZEEL home" className="rounded-[3px]"><Wordmark /></Link>
          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex gap-1">
              {LINKS.map(([href, label]) => {
                const here = path === href || path.startsWith(`${href}/`);
                return <li key={href}><Link href={href} aria-current={here ? 'page' : undefined} className={cx('nav-link plate block rounded-[3px] px-3.5 py-2 text-[1.2rem]')}>{label}</Link></li>;
              })}
            </ul>
          </nav>
          <div className="flex items-center">
            <SoundToggle className={icon} />
            <Link href="/account#wishlist" className={cx(icon, 'max-sm:hidden')} aria-label={`Wishlist${ready && wish ? `, ${wish} saved` : ''}`}><Heart /><Badge n={wish} /></Link>
            <Link href="/cart" className={icon} aria-label={`Cart${ready && cart ? `, ${cart} motorcycle${cart > 1 ? 's' : ''}` : ''}`}><Bag /><Badge n={cart} /></Link>
            <Link href={user ? '/account' : '/sign-in'} className={cx(icon, 'max-sm:hidden sm:flex sm:w-auto sm:gap-1.5 sm:px-3')}><Person /><span className="plate text-[1.12rem]">{user ? user.firstName : 'Sign in'}</span></Link>
            {user?.admin && <Link href="/admin" className="btn btn-line btn-small ml-2 max-lg:hidden">Admin</Link>}
            <button type="button" className={cx(icon, 'lg:hidden')} aria-label="Open menu" onClick={() => menu.current?.showModal()}><Menu /></button>
          </div>
        </div>
      </header>
      <dialog ref={menu} aria-label="Menu" className="night grain fixed inset-0 h-dvh w-full" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) menu.current?.close(); }}>
        <div className="relative flex h-full flex-col overflow-y-auto px-[var(--edge)] pb-8">
          <div className="flex h-[var(--head)] shrink-0 items-center justify-between"><Wordmark /><button type="button" autoFocus className={icon} aria-label="Close menu" onClick={() => menu.current?.close()}><Close /></button></div>
          <nav aria-label="Main" className="my-auto py-6"><ul className="grid gap-1">
            {LINKS.map(([href, label], i) => <li key={href} className="menu-line" style={{ '--i': i } as CSSProperties}><Link href={href} className="font-display block py-1.5 text-[clamp(2.2rem,10vw,3.4rem)] leading-tight">{label}</Link></li>)}
          </ul></nav>
          <div className="flex flex-wrap gap-3">
            <Link href={user ? '/account' : '/sign-in'} className="btn">{user ? 'Your account' : 'Sign in'}</Link>
            <Link href="/account#wishlist" className="btn btn-line">Wishlist</Link>
            {user?.admin && <Link href="/admin" className="btn btn-line">Admin</Link>}
          </div>
        </div>
      </dialog>
    </>
  );
}
