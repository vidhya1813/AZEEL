'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { useGarageStore } from './garage';
import { Close } from './icons';

export function Toast() {
  const notice = useGarageStore((s) => s.notice), hush = useGarageStore((s) => s.hush);
  useEffect(() => { if (!notice) return; const t = setTimeout(hush, 6500); return () => clearTimeout(t); }, [notice, hush]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4 max-sm:bottom-24">
      {notice && (
        <div key={notice.id} className="night rise pointer-events-auto flex items-center gap-4 rounded-[3px] py-2 pl-5 pr-2 shadow-xl ring-1 ring-night-line">
          <p className="text-[1.05rem]">{notice.text}</p>
          {notice.href && <Link href={notice.href} onClick={hush} className="plate link whitespace-nowrap text-[1.12rem] text-gold-pale">{notice.action}</Link>}
          <button type="button" onClick={hush} aria-label="Dismiss" className="grid size-10 shrink-0 place-items-center"><Close /></button>
        </div>
      )}
    </div>
  );
}
