'use client';
import { useEffect, useRef, useState } from 'react';
import { cx } from '@/lib/format';
import { voiceFor } from '@/lib/sound/voice';
import type { Specs } from '@/lib/types';
import { Ignition, Revs, Speaker } from '../icons';
import { present, pulse, setClose, startEngine, stopEngine, throttle, toggleSound, useSound, watch } from './player';

/** Sits in the page frame once and holds the sound setting for every page. */
export function SoundSync() { useEffect(watch, []); return null; }

export function SoundToggle({ className }: { className?: string }) {
  const on = useSound((s) => s.on);
  return <button type="button" className={className} aria-pressed={on} aria-label="Sound" title={on ? 'Sound is on' : 'Sound is off'} onClick={toggleSound}><Speaker off={!on} /></button>;
}

/** Tells the player which motorcycle is on the stage, and whether the stage is in view. Returns true while its engine runs. */
export function useEngineOf(slug: string, specs: Specs, inView: boolean) {
  const running = useSound((s) => s.engine);
  // Only a different motorcycle counts as a change, not a refreshed copy of the same one.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { present(voiceFor(specs)); }, [slug]);
  useEffect(() => () => present(null), []);
  useEffect(() => { setClose(inView); }, [inView]);
  return running;
}

export function EngineButton({ className, name = 'engine', compact }: { className?: string; name?: string; compact?: boolean }) {
  const running = useSound((s) => s.engine), label = `${running ? 'Stop' : 'Start'} ${name}`;
  return <button type="button" className={cx(className, compact && running && '!bg-gold !text-night')} onClick={() => (running ? stopEngine() : startEngine())}><Ignition />{compact ? <span className="max-md:sr-only">{label}</span> : label}</button>;
}

/** The starter button of the opening scene. While the engine runs, the ring around it shows how fast. */
export function Starter({ name = 'the engine' }: { name?: string }) {
  const running = useSound((s) => s.engine), cap = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!running) return;
    let id = 0, shown = 0;
    const read = () => {
      const top = useSound.getState().voice?.top ?? 6500;
      shown += (Math.min(1, pulse.rpm / top) - shown) * 0.18;
      cap.current?.style.setProperty('--rev', shown.toFixed(3));
      id = requestAnimationFrame(read);
    };
    id = requestAnimationFrame(read);
    return () => cancelAnimationFrame(id);
  }, [running]);
  return (
    <button type="button" className="starter" data-running={running || undefined} onClick={() => (running ? stopEngine() : startEngine())}>
      <span ref={cap} className="starter-cap"><Ignition /></span>{running ? 'Stop' : 'Start'} {name}
    </button>
  );
}

/** Works like a twist grip: revs for as long as it is held. A quick tap still gives a proper blip. */
export function RevButton({ className, compact }: { className?: string; compact?: boolean }) {
  const running = useSound((s) => s.engine), [held, setHeld] = useState(false);
  const since = useRef(0), later = useRef<ReturnType<typeof setTimeout>>(undefined);
  const twist = () => { clearTimeout(later.current); since.current = performance.now(); setHeld(true); throttle(0.88); };
  const release = () => { clearTimeout(later.current); later.current = setTimeout(() => { setHeld(false); throttle(0); }, Math.max(0, 280 - (performance.now() - since.current))); };
  useEffect(() => () => { clearTimeout(later.current); throttle(0); }, []);
  const key = (e: React.KeyboardEvent) => e.key === ' ' || e.key === 'Enter';
  return (
    <button type="button" disabled={!running} aria-label="Rev, hold to keep revving" title="Hold to rev" className={cx('touch-none select-none disabled:opacity-45', className, held && '!bg-gold !text-night')}
      onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); twist(); }} onPointerUp={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (key(e)) { e.preventDefault(); if (!e.repeat) twist(); } }} onKeyUp={(e) => { if (key(e)) { e.preventDefault(); release(); } }} onBlur={() => { if (held) release(); }}
      onClick={(e) => { if (e.detail === 0 && !held) { twist(); release(); } }}><Revs />{!compact && 'Rev'}</button>
  );
}
