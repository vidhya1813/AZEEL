'use client';
import { useEffect, useState, type RefObject } from 'react';

/** True from the first time the element is properly on screen. */
export function useSeen(ref: RefObject<Element | null>, amount = 0.3) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current || seen) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setSeen(true); }, { threshold: amount });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, amount, seen]);
  return seen;
}
