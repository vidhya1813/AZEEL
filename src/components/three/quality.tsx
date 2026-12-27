'use client';
import { PerformanceMonitor } from '@react-three/drei';
import { Component, useEffect, useState, type ReactNode, type RefObject } from 'react';

export interface Quality { lite: boolean; reduced: boolean; dpr: [number, number] }

/** Null until measured in the browser. Phones and small machines get the lighter model and no live shadows. */
export function useQuality(): Quality | null {
  const [q, setQ] = useState<Quality | null>(null);
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => {
      const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
      const lite = matchMedia('(pointer: coarse)').matches || innerWidth < 820 || (nav.deviceMemory ?? 8) <= 4 || navigator.hardwareConcurrency <= 4 || Boolean(nav.connection?.saveData);
      setQ({ lite, reduced: reduced.matches, dpr: [1, lite ? 1.5 : 1.75] });
    };
    read();
    reduced.addEventListener('change', read);
    return () => reduced.removeEventListener('change', read);
  }, []);
  return q;
}

let tired = false;
/** Smooth beats sharp. A machine that cannot keep up draws fewer pixels from then on, on every page of the visit. */
export function useSharpness(q: Quality | null): [number | [number, number], () => void] {
  const [low, setLow] = useState(tired);
  return [low ? 1 : q?.dpr ?? 1, () => { tired = true; setLow(true); }];
}
/** Watches the frame rate, but only once the model is in and settled. Loading is always uneven and says nothing. */
export function KeepUp({ ready, onTired }: { ready: boolean; onTired: () => void }) {
  const [watch, setWatch] = useState(false);
  useEffect(() => { if (!ready) return; const t = setTimeout(() => setWatch(true), 4000); return () => clearTimeout(t); }, [ready]);
  return watch && !tired ? <PerformanceMonitor bounds={() => [46, 200]} iterations={6} onDecline={onTired} /> : null;
}

/** Rendering stops completely while the stage is off screen or the tab is hidden. */
export function useOnScreen(ref: RefObject<Element | null>, margin = '80px') {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    let seen = false;
    const apply = () => setOn(seen && !document.hidden);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; apply(); }, { rootMargin: margin });
    io.observe(ref.current);
    document.addEventListener('visibilitychange', apply);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', apply); };
  }, [ref, margin]);
  return on;
}

/** If WebGL or a model fails, the still image underneath stays and the page carries on. */
export class StageBoundary extends Component<{ children: ReactNode; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.warn('[3D stage]', e); this.props.onFail?.(); }
  render() { return this.state.failed ? null : this.props.children; }
}
