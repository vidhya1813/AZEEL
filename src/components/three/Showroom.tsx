'use client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { cx, inrRange } from '@/lib/format';
import type { Colour, Motorcycle } from '@/lib/types';
import { Arrow } from '../icons';
import { CartButton, WishButton } from '../shop/actions';
import { EngineButton, RevButton, useEngineOf } from '../sound/controls';
import { play } from '../sound/player';
import { TankChip } from '../ui';
import { Bike, still, type Drive } from './Bike';
import { KeepUp, StageBoundary, useOnScreen, useQuality, useSharpness } from './quality';
import { FloorShadow, Studio } from './Studio';

const RADIUS = 9;
const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

/** Chequered floor of an old dealership: cream and charcoal tiles, worn unevenly. */
const floor = () => {
  const t = canvas(1024, 1024, (g) => {
    let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = r() * 10; g.fillStyle = (x + y) % 2 ? `rgb(${30 + v},${26 + v},${22 + v})` : `rgb(${150 + v * 2},${136 + v * 2},${110 + v * 2})`; g.fillRect(x * 128, y * 128, 128, 128);
      g.strokeStyle = 'rgba(10,8,6,.55)'; g.lineWidth = 2; g.strokeRect(x * 128, y * 128, 128, 128);
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(20,14,8,${r() * 0.06})`; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 10 + r() * 90, 4 + r() * 20, r() * 3, 0, 7); g.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
};
/** One bay: wainscot, plaster, and a lit arch with the model's name lettered above it. */
const bay = (name: string, face: string) => canvas(768, 1024, (g) => {
  g.fillStyle = '#33291f'; g.fillRect(0, 0, 768, 1024);
  g.fillStyle = '#1d1712'; g.fillRect(0, 730, 768, 294);
  g.strokeStyle = 'rgba(207,163,84,.30)'; g.lineWidth = 3; for (const x of [18, 208, 398, 588]) g.strokeRect(x, 762, 162, 190);
  g.fillStyle = '#a57c3b'; g.fillRect(0, 722, 768, 6);
  const arch = (o: number) => { g.beginPath(); g.moveTo(94 + o, 722); g.lineTo(94 + o, 400); g.arc(384, 400, 290 - o, Math.PI, 0); g.lineTo(674 - o, 722); };
  const lit = g.createRadialGradient(384, 560, 20, 384, 470, 430); lit.addColorStop(0, '#d9a557'); lit.addColorStop(0.45, '#8c5f2a'); lit.addColorStop(1, '#3a2817');
  arch(0); g.fillStyle = lit; g.fill(); g.strokeStyle = '#c4994e'; g.lineWidth = 9; g.stroke(); arch(18); g.lineWidth = 2; g.stroke();
  g.fillStyle = '#e6c98e'; g.textAlign = 'center'; let size = 74; do { g.font = `400 ${size}px ${face}`; size -= 2; } while (g.measureText(name).width > 520);
  g.fillText(name, 384, 330);
});

function Bay({ bike, colour, angle, near, current, lite, drive, onReady }: { bike: Motorcycle; colour: Colour; angle: number; near: boolean; current: boolean; lite: boolean; drive: Drive; onReady: () => void }) {
  const idle = useMemo(still, []);
  const map = useMemo(() => bay(bike.name, getComputedStyle(document.documentElement).getPropertyValue('--font-gloock').split(',')[0].trim() || 'serif'), [bike.name]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <group position={[Math.sin(angle) * RADIUS, 0, -Math.cos(angle) * RADIUS]} rotation-y={-angle}>
      <mesh position={[0, 2.1, -1.9]}><planeGeometry args={[3.95, 5.25]} /><meshStandardMaterial map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={0.34} roughness={0.9} envMapIntensity={0.15} /></mesh>
      <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[1.42, 1.46, 0.1, 64]} /><meshStandardMaterial color="#241c15" roughness={0.45} metalness={0.2} /></mesh>
      <mesh position={[0, 0.101, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[1.35, 1.365, 80]} /><meshBasicMaterial color="#c4994e" toneMapped={false} /></mesh>
      {near && (
        <Suspense fallback={null}>
          <group position={[0, 0.1, 0]} rotation-y={-0.42}><group position={[-0.7, 0, 0]}>
            {/* The one you are looking at gets full detail. Its neighbours are drawn from the light version. */}
            <Bike slug={bike.slug} colour={colour} lite={lite || !current} drive={current ? drive : idle} lampLight={false} onReady={current ? onReady : undefined} />
            <FloorShadow opacity={0.85} />
          </group></group>
        </Suspense>
      )}
    </group>
  );
}

function Walk({ yaw, reduced }: { yaw: React.RefObject<number>; reduced: boolean }) {
  const { camera, size } = useThree();
  const lamp = useRef<THREE.SpotLight>(null), aim = useMemo(() => new THREE.Object3D(), []), now = useRef<number | null>(null);
  useFrame(({ pointer }, raw) => {
    const a = (now.current ??= yaw.current); now.current = a + (yaw.current - a) * (reduced ? 1 : 1 - Math.exp(-Math.min(raw, 0.05) * 7));
    const t = now.current, wide = size.width / size.height, back = Math.min(8.6, 4.5 * Math.max(1, 1.5 / wide)), r = RADIUS - back;
    const px = reduced ? 0 : pointer.x * 0.12;
    camera.position.set(Math.sin(t) * r + Math.cos(t) * px, 1.35 + (reduced ? 0 : pointer.y * 0.06), -Math.cos(t) * r + Math.sin(t) * px);
    // The panel of text sits low on phones and left on wide screens, so the bike is framed to the free side.
    const side = wide > 1.1 ? -0.62 : 0, low = wide > 1.1 ? 0.78 : 0.25;
    camera.lookAt(Math.sin(t) * RADIUS + Math.cos(t) * side, low, -Math.cos(t) * RADIUS + Math.sin(t) * side);
    lamp.current?.position.set(Math.sin(t) * (RADIUS - 2.6), 4.2, -Math.cos(t) * (RADIUS - 2.6)); aim.position.set(Math.sin(t) * RADIUS, 0.4, -Math.cos(t) * RADIUS);
  });
  return <><primitive object={aim} /><spotLight ref={lamp} target={aim} angle={0.62} penumbra={0.8} intensity={70} decay={1.7} color="#ffe0b0" /></>;
}

export default function Showroom({ bikes, first }: { bikes: Motorcycle[]; first: number }) {
  const n = bikes.length, step = (Math.PI * 2) / n;
  const box = useRef<HTMLDivElement>(null), on = useOnScreen(box), q = useQuality();
  const [dpr, tire] = useSharpness(q);
  const [turn, setTurn] = useState(first), [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const yaw = useRef(first * step), drag = useRef<{ x: number; yaw: number; moved: boolean } | null>(null);
  const drive = useMemo<Drive>(still, []);
  const i = ((turn % n) + n) % n, bike = bikes[i];
  const colourOf = (b: Motorcycle) => b.colours.find((c) => c.id === picked[b.slug]) ?? b.colours[0];
  const colour = colourOf(bike);
  const done = useCallback(() => setReady(true), []);
  useEngineOf(bike.slug, bike.specs, on);
  useEffect(() => { drive.runs = q ? !q.reduced : false; }, [q, drive]);

  const go = useCallback((to: number) => { yaw.current = to * step; setTurn(to); }, [step]);
  const arrived = useRef(false);
  useEffect(() => {
    drive.lamp = 0;
    const walked = arrived.current; arrived.current = true;
    if (walked) play('step');
    const t = gsap.to(drive, { lamp: 1, duration: 0.4, delay: 0.9, onStart: () => { if (walked) play('lamp'); } });
    window.history.replaceState(null, '', `/showroom?m=${bike.slug}`);
    return () => { t.kill(); };
  }, [bike.slug, drive]);

  if (failed) return (
    <div className="shell pt-[calc(var(--head)+3rem)] pb-16"><h1 className="t-1">The showroom needs 3D graphics</h1><p className="t-lead soft mt-4 max-w-[36rem]">This device or browser could not start it. Every motorcycle is in the collection, with pictures and full details.</p><Link href="/motorcycles" className="btn mt-8">See the collection</Link></div>
  );
  return (
    <div ref={box} data-stage className="grain relative h-svh min-h-[38rem] touch-pan-y select-none overflow-hidden" role="region" aria-label="Virtual showroom" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(turn + 1); if (e.key === 'ArrowLeft') go(turn - 1); }}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('button,a')) drag.current = { x: e.clientX, yaw: yaw.current, moved: false }; }}
      onPointerMove={(e) => { const d = drag.current; if (d && Math.abs(e.clientX - d.x) > 6) { d.moved = true; yaw.current = d.yaw - ((e.clientX - d.x) / innerWidth) * step * 2.2; } }}
      onPointerUp={() => { const d = drag.current; drag.current = null; if (d?.moved) { const swipe = yaw.current - d.yaw; go(turn + (Math.abs(swipe) > step * 0.18 ? Math.sign(swipe) * Math.max(1, Math.round(Math.abs(swipe) / step)) : 0)); } }}
      onPointerCancel={() => { drag.current = null; yaw.current = turn * step; }}>
      {q && (
        <StageBoundary onFail={() => setFailed(true)}>
          <Canvas className={cx('!absolute inset-0 transition-opacity duration-1000', ready ? 'opacity-100' : 'opacity-0')} dpr={dpr} frameloop={on ? 'always' : 'never'} aria-hidden="true"
            gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.1, powerPreference: 'high-performance' }} camera={{ fov: 34, near: 0.1, far: 40, position: [0, 1.4, 0] }}>
            <color attach="background" args={['#120e0b']} /><fog attach="fog" args={['#120e0b', 9, 19]} />
            <Studio warm level={0.8} />
            <Tiles />
            {bikes.map((b, k) => {
              const away = Math.min(Math.abs(k - i), n - Math.abs(k - i));
              return away <= 3 && <Bay key={b.slug} bike={b} colour={colourOf(b)} angle={k * step} near={away <= (q.lite ? 1 : 2)} current={k === i} lite={q.lite} drive={drive} onReady={done} />;
            })}
            <Walk yaw={yaw} reduced={q.reduced} />
            <KeepUp ready={ready} onTired={tire} />
            </Canvas>
        </StageBoundary>
      )}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#14110ef2_8%,transparent_52%)] md:bg-[linear-gradient(100deg,#14110ee0_4%,transparent_46%)]" />
      {!ready && <p className="plate absolute inset-x-0 top-1/3 text-center text-[1.3rem] text-gold-pale motion-safe:animate-[breathe_1.6s_ease-in-out_infinite]">Turning on the lights</p>}
      <div className="shell pointer-events-none absolute inset-0 flex flex-col justify-end pb-6 md:justify-center md:pb-0">
        <div className="pointer-events-auto max-w-[25rem]" aria-live="polite">
          <h1 className="t-1">{bike.name}</h1>
          <p className="t-lead mt-2 max-md:hidden">{bike.tagline}</p>
          <p className="plate mt-2 text-[1.3rem] text-gold-pale">{inrRange(bike.priceLow, bike.priceHigh)}</p>
          <p className="soft text-[1rem]">Ex-showroom Chennai</p>
          <div className="mt-3 flex flex-wrap gap-0.5" role="group" aria-label="Colour">
            {bike.colours.map((c) => <button key={c.id} type="button" aria-label={c.name} title={c.name} aria-pressed={c.id === colour.id} onClick={() => { play('tick'); setPicked({ ...picked, [bike.slug]: c.id }); }} className={cx('grid h-10 w-11 place-items-center rounded-full border-b-[3px]', c.id === colour.id ? 'border-gold bg-paper/10' : 'border-transparent hover:bg-paper/10')}><TankChip colour={c} className="w-9" /></button>)}
          </div>
          <p className="plate mt-1 text-[1.15rem]">{colour.name}</p>
          <div className="mt-4 flex flex-wrap gap-2.5"><Link href={`/motorcycles/${bike.slug}?colour=${colour.id}`} className="btn">Look closer</Link><CartButton item={{ slug: bike.slug, colourId: colour.id }} className="max-sm:hidden" /><WishButton item={{ slug: bike.slug, colourId: colour.id }} name={bike.name} className="size-[3.1rem]" /></div>
        </div>
      </div>
      <div className="absolute bottom-6 left-[var(--edge)] flex items-center gap-2 max-md:bottom-auto max-md:top-[calc(var(--head)+0.5rem)]">
        <span className="plate mr-2 text-[1.15rem] tabular-nums">{i + 1} of {n}</span>
        <button type="button" aria-label="Previous motorcycle" onClick={() => go(turn - 1)} className="grid size-12 place-items-center rounded-full bg-paper text-ink hover:bg-gold-pale"><Arrow className="rotate-180" /></button>
        <button type="button" aria-label="Next motorcycle" onClick={() => go(turn + 1)} className="grid size-12 place-items-center rounded-full bg-paper text-ink hover:bg-gold-pale"><Arrow /></button>
        <EngineButton compact className="plate ml-2 flex h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-night/70 text-[1.15rem] ring-1 md:px-4 ring-inset ring-paper/60 hover:bg-night-raised" />
        <RevButton compact className="grid size-12 place-items-center rounded-full bg-night/70 text-[1.25rem] ring-1 ring-inset ring-paper/60 enabled:hover:bg-night-raised" />
      </div>
    </div>
  );
}

function Tiles() {
  const map = useMemo(floor, []);
  useEffect(() => () => map.dispose(), [map]);
  return <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[34, 34]} /><meshStandardMaterial map={map} roughness={0.34} metalness={0.05} envMapIntensity={0.55} /></mesh>;
}
