'use client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Image from 'next/image';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { cx } from '@/lib/format';
import type { Colour, Specs } from '@/lib/types';
import { useEngineOf } from '../sound/controls';
import { breeze, throttle } from '../sound/player';
import { DialFace } from '../shop/Dials';
import { Dust, Rush } from './Air';
import { Bike, modelUrl, patient, still, type Drive } from './Bike';
import { KeepUp, StageBoundary, useOnScreen, useQuality, useSharpness } from './quality';
import { FloorShadow, Studio } from './Studio';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** What the scroll timeline moves. Plain numbers, read once per frame. sx and sy slide the picture aside to leave room for the words. */
const START = { cx: 0.72, cy: 0.98, cz: 4.7, tx: 0.72, ty: 0.86, tz: 0, key: 1, wall: 1, lamp: 1, speed: 0, steer: 0, road: 0, sx: 0, sy: 0.1 };
type Pose = typeof START;
/** The opening sequence has its own multipliers, so it can play while someone is already scrolling. */
interface Rig extends Pose { post: number; open: { key: number; wall: number; lamp: number; push: number } }
/** Wheel speed on the open road, in radians a second: about 45 km/h, which is what the little clock beside the words shows. */
const TOP = 38, KMH = 0.33 * 3.6;
const MOVES: Partial<Pose>[] = [
  { cx: 3.35, cy: 0.98, cz: 1.75, tx: 1.05, ty: 0.72, tz: 0.12, wall: 0.1, key: 0.42, steer: 0.16, sx: 0.17, sy: 0 },
  { cx: 0.98, cy: 0.62, cz: 1.72, tx: 0.62, ty: 0.44, tz: 0, wall: 0.1, key: 0.95, steer: 0, lamp: 0.4, sx: -0.2 },
  { cx: 1.75, cy: 1.42, cz: 1.75, tx: 0.8, ty: 0.8, wall: 0.14, key: 1.05, sx: 0.19 },
  { cx: -2.35, cy: 1.0, cz: 2.55, tx: 0.95, ty: 0.62, wall: 0, key: 0.55, lamp: 1, speed: TOP, road: 1, sx: -0.15 },
];
const POSES = MOVES.reduce<Pose[]>((all, m) => [...all, { ...all[all.length - 1], ...m }], [START]);

/** The name painted on the workshop wall, in the site's own display face, behind the motorcycle. */
function PaintedWall({ rig }: { rig: Rig }) {
  const [map, setMap] = useState<THREE.CanvasTexture | null>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null), wall = useRef<THREE.Mesh>(null), light = useRef<THREE.SpotLight>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let live = true, tex: THREE.CanvasTexture | undefined;
    const face = getComputedStyle(document.documentElement).getPropertyValue('--font-gloock').split(',')[0].trim() || 'serif';
    void document.fonts.load(`400 400px ${face}`).catch(() => {}).then(() => {
      if (!live) return;
      const c = document.createElement('canvas');
      c.width = 2048; c.height = 1024;
      const g = c.getContext('2d')!;
      g.fillStyle = '#2b231b'; g.fillRect(0, 0, 2048, 1024);
      // Trowelled plaster: overlapping soft strokes. Seeded, so the wall is the same on every visit.
      let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 900; i++) {
        g.save(); g.translate(r() * 2048, r() * 1024); g.rotate((r() - 0.5) * 1.2);
        g.fillStyle = r() > 0.5 ? `rgba(92,74,54,${r() * 0.07})` : `rgba(10,7,5,${r() * 0.09})`; g.beginPath(); g.ellipse(0, 0, 40 + r() * 170, 6 + r() * 26, 0, 0, 7); g.fill(); g.restore();
      }
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `400 640px ${face}`;
      const w = g.measureText('AZEEL').width, k = 1540 / w;
      g.save(); g.translate(1024, 700); g.scale(k, k);
      g.fillStyle = '#c4994e'; g.fillText('AZEEL', 0, 0); g.restore();
      // Hand-painted lettering loses flakes over the years.
      for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(43,35,27,${0.25 + r() * 0.6})`; const z = r() * r() * 7; g.fillRect(r() * 2048, r() * 1024, z, z * (0.4 + r())); }
      tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      setMap(tex); invalidate();
    });
    return () => { live = false; tex?.dispose(); };
  }, [invalidate]);
  const aim = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0.72, 1.35, -1.7); return o; }, []);
  useFrame(({ size }) => {
    const lit = rig.wall * rig.open.wall;
    if (light.current) {
      // The workshop lamp has nothing to do on the road, so there it plays every street lamp that goes by. One light fewer to draw.
      const out = rig.road > 0.5;
      light.current.intensity = out ? 150 * (rig.road - 0.5) : 95 * lit;
      light.current.position.set(out ? rig.post : 0.72, out ? 3.4 : 4.6, out ? 1.1 : 1.9);
      if (out) aim.position.set(rig.post - 0.3, 0.4, 0); else aim.position.set(0.72, 1.35, -1.7);
    }
    mat.current?.color.setScalar(0.03 + 0.97 * lit);
    // Out on the road there is no wall for the street lamps to fall on.
    if (mat.current) mat.current.opacity = 1 - rig.road;
    // On tall screens the name shrinks to fit across, and comes down to meet the motorcycle.
    const k = Math.min(1, Math.max(0.5, size.width / size.height / 1.15));
    wall.current?.scale.setScalar(k);
    if (wall.current) { wall.current.position.y = 1.5 - (1 - k) * 0.5; wall.current.visible = rig.road < 0.99; }
  });
  return (
    <>
      <primitive object={aim} />
      <spotLight ref={light} position={[0.72, 4.6, 1.9]} target={aim} angle={0.78} penumbra={0.9} decay={1.7} color="#ffdcab" />
      <mesh ref={wall} position={[0.72, 1.5, -1.7]} renderOrder={-1}><planeGeometry args={[7.2, 3.6]} />{map && <meshStandardMaterial ref={mat} map={map} transparent roughness={0.92} envMapIntensity={0.12} />}</mesh>
    </>
  );
}

function Road({ rig }: { rig: Rig }) {
  const marks = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = marks.current;
    if (!g) return;
    g.visible = rig.road > 0.01;
    g.children.forEach((m) => { m.position.x -= rig.speed * 0.33 * Math.min(dt, 0.05); if (m.position.x < -9) m.position.x += 21; ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = rig.road * 0.55; });
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0.7, 0, 0]}><circleGeometry args={[9, 64]} /><meshStandardMaterial color="#1a1511" roughness={0.55} metalness={0.15} envMapIntensity={0.5} /></mesh>
      <group ref={marks}>{Array.from({ length: 7 }, (_, i) => <mesh key={i} rotation-x={-Math.PI / 2} position={[-9 + i * 3, 0.004, 1.15]}><planeGeometry args={[1.5, 0.09]} /><meshBasicMaterial color="#d9c398" transparent opacity={0} /></mesh>)}</group>
    </>
  );
}

function Director({ rig, drive, reduced }: { rig: Rig; drive: Drive; reduced: boolean }) {
  const { size, scene } = useThree(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const at = useMemo(() => new THREE.Vector3(0.72, 0.86, 0), []), to = useMemo(() => new THREE.Vector3(), []), aim = useMemo(() => new THREE.Vector3(), []);
  const first = useRef(true), slide = useMemo(() => ({ x: 0, y: 0 }), []);
  useFrame(({ pointer }, raw) => {
    const dt = Math.min(raw, 0.05), wide = size.width / size.height;
    aim.set(rig.tx, rig.ty, rig.tz);
    to.set(rig.cx, rig.cy, rig.cz).sub(aim).multiplyScalar((wide < 1.5 ? Math.min(1.9, 1.5 / wide) : 1) * rig.open.push).add(aim);
    if (!reduced) { to.x += pointer.x * 0.09; to.y += pointer.y * 0.05; }
    const k = reduced || first.current ? 1 : 1 - Math.exp(-dt * 6);
    first.current = false;
    camera.position.lerp(to, k); at.lerp(aim, k);
    // The road rushes at the edges of your eye before it moves in the middle.
    if (!reduced) { camera.fov = 33 + rig.road * 9; if (rig.road > 0.02) camera.position.y += Math.sin(performance.now() * 0.021) * 0.0022 * rig.road; }
    camera.lookAt(at);
    slide.x += ((wide < 1 ? 0 : rig.sx) - slide.x) * k; slide.y += ((wide < 1 ? 0.2 : rig.sy) - slide.y) * k;
    camera.setViewOffset(size.width, size.height, -slide.x * size.width, slide.y * size.height, size.width, size.height);
    drive.lamp = rig.lamp * rig.open.lamp; drive.speed = rig.speed; drive.steer = rig.steer; drive.runs = !reduced;
    // Scrolling into the ride opens the throttle, and the wind picks up with it.
    throttle((rig.speed / TOP) * 0.42); breeze(rig.speed / TOP);
    scene.environmentIntensity = 0.02 + 0.92 * rig.key * rig.open.key;
  });
  return null;
}

/** Reads the wheels in the scene, so it climbs exactly as fast as you scroll. */
function Clock({ drive, on }: { drive: Drive; on: boolean }) {
  const needle = useRef<SVGGElement>(null), figure = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!on) return;
    let id = 0, was = -1;
    // Only touches the page when the speed has really changed. At a steady pace it costs nothing.
    const read = () => { id = requestAnimationFrame(read); const v = drive.speed * KMH; if (Math.abs(v - was) < 0.05) return; was = v; if (needle.current) needle.current.style.rotate = `${-130 + (v / 80) * 260}deg`; if (figure.current) figure.current.textContent = String(Math.round(v)); };
    id = requestAnimationFrame(read);
    return () => cancelAnimationFrame(id);
  }, [drive, on]);
  return <div aria-hidden="true" className="mb-6 flex items-end gap-4"><div className="w-36 rounded-full shadow-[0_14px_24px_#0009]"><DialFace lo={0} hi={80} step={20} needle={needle} /></div><p className="plate pb-3 text-[1.2rem]"><span ref={figure} className="figure mr-1.5 text-[3rem] text-gold-pale">0</span>km/h</p></div>;
}

export interface Act { id: string; body: ReactNode; side: 'left' | 'right' }
interface Props { slug: string; name: string; colours: Colour[]; specs: Specs; intro: ReactNode; acts: Act[] }

/**
 * The opening film. The page scrolls normally; GSAP maps that scroll to camera, light, paint and wheels.
 * The words are ordinary HTML in document order, so the story survives without 3D, motion or JavaScript.
 */
export default function HomeStage({ slug, name, colours, specs, intro, acts }: Props) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const rig = useMemo<Rig>(() => ({ ...START, post: 9, open: { key: 1, wall: 1, lamp: 1, push: 1 } }), []), drive = useMemo<Drive>(still, []);
  const q = useQuality(), on = useOnScreen(stage, '-12% 0px');
  const [dpr, tire] = useSharpness(q);
  useEngineOf(slug, specs, on);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [paint, setPaint] = useState(0);
  const done = useCallback(() => setReady(true), []);
  const lite = q?.lite ?? false, reduced = q?.reduced ?? true;

  // The opening moment, once the motorcycle is there: darkness, then the headlamp, then the wall.
  useGSAP(() => {
    if (!ready || reduced || window.scrollY > innerHeight * 0.4) return;
    const o = Object.assign(rig.open, { key: 0, wall: 0, lamp: 0, push: 0.88 });
    gsap.timeline()
      .to(o, { lamp: 1, duration: 0.05 }, 0.35).to(o, { lamp: 0.15, duration: 0.06 }, 0.46).to(o, { lamp: 1, duration: 0.3 }, 0.58)
      .to(o, { wall: 1, duration: 2.2, ease: 'power2.out' }, 1.0).to(o, { key: 1, duration: 2.4, ease: 'power1.inOut' }, 1.2)
      .to(o, { push: 1, duration: 3, ease: 'power2.out' }, 0.5);
  }, { dependencies: [ready, reduced], scope: root });

  useGSAP(() => {
    const panels = gsap.utils.toArray<HTMLElement>('[data-act]');
    if (reduced) {
      // No travelling camera: each part of the story cuts straight to its own view.
      panels.forEach((p, i) => ScrollTrigger.create({ trigger: p, start: 'top 60%', onEnter: () => gsap.set(rig, POSES[i + 1]), onLeaveBack: () => gsap.set(rig, POSES[i]) }));
    } else {
      const el = root.current!, vh = innerHeight, span = el.offsetHeight - vh, top = el.getBoundingClientRect().top;
      const tl = gsap.timeline({ defaults: { ease: 'power1.inOut' }, scrollTrigger: { trigger: el, start: 'top top', end: 'bottom bottom', scrub: true } });
      panels.forEach((p, i) => {
        const r = p.getBoundingClientRect(), from = (r.top - top - vh) / span, to = (r.top - top + r.height / 2 - vh / 2) / span;
        tl.fromTo(rig, POSES[i], { ...POSES[i + 1], duration: to - from, immediateRender: false }, from);
      });
      tl.set({}, {}, 1);
    }
    const third = panels[2];
    if (third) ScrollTrigger.create({ trigger: third, start: 'top 55%', end: 'bottom 45%', onUpdate: (t) => setPaint(Math.min(colours.length - 1, Math.floor(t.progress * colours.length))), onLeaveBack: () => setPaint(0) });
  }, { dependencies: [reduced], scope: root });

  return (
    <section ref={root} data-stage className="night relative" aria-label="Introducing AZEEL">
      <div ref={stage} className="grain sticky top-0 h-svh overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,#3a2d1f,#14110e_68%)]" />
        <div className="absolute inset-0"><Image src={`/images/bikes/${slug}-${colours[0].id}-side.webp`} alt="" fill priority sizes="100vw" className={cx('object-contain px-[8%] pt-[4.5rem] pb-[38svh] transition-opacity duration-500', ready && 'opacity-0')} /></div>
        {q && !failed && (
          <StageBoundary onFail={() => setFailed(true)}>
            <Canvas aria-label={`${name} in a dark workshop, headlamp on`} role="img" className={cx('!absolute inset-0 !pointer-events-none', ready ? 'opacity-100' : 'opacity-0')} dpr={dpr} frameloop={on ? 'always' : 'never'} eventSource={root as React.RefObject<HTMLElement>} eventPrefix="client"
              gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05, powerPreference: 'high-performance' }} camera={{ position: [0.72, 0.98, 4.7], fov: 33, near: 0.05, far: 30 }}>
              <color attach="background" args={['#100d0a']} /><fog attach="fog" args={['#100d0a', 6, 13]} />
              <Suspense fallback={null}>
                <Studio warm />
                <PaintedWall rig={rig} />
                <Bike slug={slug} colour={colours[paint]} lite={lite} drive={drive} onReady={done} />
              </Suspense>
              <Road rig={rig} />
              {!reduced && <><Dust power={() => drive.lamp} count={lite ? 140 : 320} /><Rush ride={() => rig} /></>}
              <KeepUp ready={ready} onTired={tire} />
              <FloorShadow opacity={0.9} />
              <Director rig={rig} drive={drive} reduced={reduced} />
            </Canvas>
          </StageBoundary>
        )}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#14110e_2%,transparent_42%)]" />
      </div>
      <div className="relative z-10 -mt-[100svh]">
        <div className="shell flex h-svh items-end pb-[clamp(2rem,6vh,4.5rem)] max-sm:pb-[5.6rem]">{intro}</div>
        {acts.map((a, i) => (
          <div key={a.id} data-act className={cx('shell flex min-h-[125svh] items-end pb-[16svh] md:items-center md:pb-0', a.side === 'right' && 'md:justify-end')}>
            <div className="w-full max-w-[27rem] [text-shadow:0_0_22px_#14110e,0_0_6px_rgb(20_17_14/.7)] max-md:rounded-[3px] max-md:bg-night/75 max-md:p-5 max-md:backdrop-blur-[2px]">
              {i === 3 && <Clock drive={drive} on={on && !reduced} />}
              {a.body}
              {i === 2 && (
                <ul className="mt-5 grid grid-cols-1 gap-0.5" aria-label={`${name} colours`}>
                  {colours.map((c, n) => <li key={c.id} className={cx('plate flex items-center gap-3 text-[1.25rem] transition-opacity duration-300', n === paint ? 'opacity-100' : 'opacity-60')}><span className="h-3 w-9 rounded-full ring-1 ring-paper/30" style={{ background: c.tank }} />{c.name}</li>)}
                </ul>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
export const preloadHome = (slug: string) => useGLTF.preload(modelUrl(slug, false), false, true, patient);
