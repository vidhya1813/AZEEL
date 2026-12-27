'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/lib/format';

/** A row of choices. One brass marker slides between them, so the eye follows what changed. */
export function Switch<T extends string>({ label, options, value, onPick, className }: { label: string; options: readonly (readonly [T, ReactNode])[]; value: T; onPick: (v: T) => void; className?: string }) {
  const row = useRef<HTMLDivElement>(null), [at, setAt] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const read = () => { const b = el.querySelector<HTMLElement>('[aria-pressed="true"]'); setAt(b && { x: b.offsetLeft, w: b.offsetWidth }); };
    read();
    // Keep the chosen one in sight when the row scrolls sideways on a phone.
    const b = el.querySelector<HTMLElement>('[aria-pressed="true"]'), box = el.parentElement;
    if (b && box && box.scrollWidth > box.clientWidth) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
    const size = new ResizeObserver(read); size.observe(el);
    return () => size.disconnect();
  }, [value]);
  return (
    <div className={cx('no-bar max-w-full overflow-x-auto', className)}>
      <div ref={row} role="group" aria-label={label} className="switch w-max">
        {at && <span aria-hidden="true" className="switch-mark" style={{ width: at.w, transform: `translateX(${at.x}px)` }} />}
        {options.map(([id, text]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onPick(id)}>{text}</button>)}
      </div>
    </div>
  );
}
