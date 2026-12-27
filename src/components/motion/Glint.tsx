'use client';
import { useEffect } from 'react';

const LIT = '.btn-line, [data-glint]';

/** One listener for the whole page. It tells whatever is under the pointer where the light falls, and the styles do the rest. */
export function Glint() {
  useEffect(() => {
    if (!matchMedia('(hover: hover)').matches) return;
    let id = 0, last: PointerEvent | null = null;
    const place = () => {
      id = 0;
      const el = (last?.target as Element | null)?.closest?.<HTMLElement>(LIT);
      if (!el || !last) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${Math.round(last.clientX - r.left)}px`); el.style.setProperty('--my', `${Math.round(last.clientY - r.top)}px`);
    };
    const move = (e: PointerEvent) => { last = e; if (!id) id = requestAnimationFrame(place); };
    addEventListener('pointermove', move, { passive: true });
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(id); };
  }, []);
  return null;
}
