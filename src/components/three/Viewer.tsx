'use client';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import Image from 'next/image';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as Controls } from 'three-stdlib';
import { cx } from '@/lib/format';
import type { Colour, Specs } from '@/lib/types';
import { Lamp, Turn } from '../icons';
import { EngineButton, RevButton, useEngineOf } from '../sound/controls';
import { play } from '../sound/player';
import { Bike, still, type Drive } from './Bike';
import { StageBoundary, useOnScreen, useQuality } from './quality';
import { FloorShadow, Studio } from './Studio';

type View = 'whole' | 'engine' | 'tank' | 'seat' | 'exhaust' | 'wheel' | 'cockpit';
/** Camera position and what it looks at, in metres. The rear axle is at x = 0 and the motorcycle faces +x. */
const VIEWS: Record<View, { label: string; cam: [number, number, number]; at: [number, number, number] }> = {
  whole: { label: 'Whole bike', cam: [2.55, 1.15, 3.15], at: [0.68, 0.56, 0] },
  engine: { label: 'Engine', cam: [0.95, 0.62, 1.35], at: [0.66, 0.42, 0] },
  tank: { label: 'Tank', cam: [1.35, 1.35, 1.15], at: [0.86, 0.85, 0] },
  seat: { label: 'Seat', cam: [-0.55, 1.35, 1.25], at: [0.35, 0.8, 0] },
  exhaust: { label: 'Exhaust', cam: [-0.75, 0.55, 1.45], at: [0.2, 0.35, 0.1] },
  wheel: { label: 'Front wheel', cam: [2.1, 0.55, 1.2], at: [1.38, 0.34, 0] },
  cockpit: { label: 'Controls', cam: [0.1, 1.5, 0.42], at: [1.05, 0.95, 0] },
};
const caption = (v: View, s: Specs, tyres: [number, number, number][] | null): string => {
  const list = (...x: (string | number | null | undefined | false)[]) => x.filter(Boolean).join('. ');
  switch (v) {
    case 'engine': return list(s.engine, `${s.cc} cc`, s.power, s.torque);
    case 'tank': return s.fuel ? `Holds ${s.fuel} litres` : '';
    case 'seat': return s.seat ? `${s.seat} mm from the ground` : '';
    case 'exhaust': return s.cylinders === 2 ? 'Two cylinders, one steady beat' : 'One cylinder';
    case 'wheel': return list(s.front && `${s.front} front`, s.abs && `${s.abs} ABS`, tyres && `${tyres[0][0]}/${tyres[0][1]}-${tyres[0][2]} tyre`);
    case 'cockpit': return list(s.gearbox, s.kerb && `${s.kerb} kg kerb weight`);
    default: return '';
  }
};

function CameraWork({ view, tick, spin, reduced, controls }: { view: View; tick: number; spin: boolean; reduced: boolean; controls: React.RefObject<Controls | null> }) {
  const { camera, size } = useThree();
  const moving = useRef(false);
  const portrait = size.width / size.height < 1;
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const v = VIEWS[view], at = new THREE.Vector3(...v.at);
    // On a tall screen the camera steps back so the whole motorcycle still fits.
    const cam = new THREE.Vector3(...v.cam).sub(at).multiplyScalar(view === 'whole' ? Math.max(1, 1.42 / (size.width / size.height)) : portrait ? 1.25 : 1).add(at);
    if (reduced || tick === 0) { camera.position.copy(cam); c.target.copy(at); c.update(); return; }
    moving.current = true;
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target)), to = new THREE.Spherical().setFromVector3(cam.sub(at));
    // Take the short way round, so the camera never flies through the engine.
    while (to.theta - from.theta > Math.PI) to.theta -= 2 * Math.PI;
    while (to.theta - from.theta < -Math.PI) to.theta += 2 * Math.PI;
    const s = { r: from.radius, p: from.phi, t: from.theta }, target = c.target.clone();
    const tl = gsap.timeline({ defaults: { duration: 1.35, ease: 'power3.inOut' }, onUpdate: () => {
      c.target.copy(target); camera.position.setFromSphericalCoords(s.r, s.p, s.t).add(target); camera.lookAt(target);
    }, onComplete: () => { moving.current = false; c.update(); } });
    tl.to(s, { r: to.radius, p: to.phi, t: to.theta }, 0).to(target, { x: at.x, y: at.y, z: at.z }, 0);
    return () => { tl.kill(); moving.current = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, tick, portrait]);
  useFrame(() => {
    const c = controls.current;
    if (!c || moving.current) return;
    c.autoRotate = spin && !reduced;
    c.update();
  });
  return null;
}

export default function Viewer({ slug, name, colour, specs, tyres }: { slug: string; name: string; colour: Colour; specs: Specs; tyres: [number, number, number][] | null }) {
  const box = useRef<HTMLDivElement>(null), controls = useRef<Controls>(null);
  const q = useQuality(), on = useOnScreen(box);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>('whole'), [tick, setTick] = useState(0);
  const [spin, setSpin] = useState(false), [lamp, setLamp] = useState(false);
  const drive = useMemo<Drive>(still, []);
  const running = useEngineOf(slug, specs, on), still3d = q?.reduced ?? true;
  useEffect(() => { drive.lamp = lamp ? 1 : 0; }, [lamp, drive]);
  useEffect(() => { drive.runs = !still3d; }, [still3d, drive]);
  // As on the real thing, the headlamp comes on with the engine.
  useEffect(() => { if (running) setLamp(true); }, [running]);
  const done = useCallback(() => setReady(true), []);
  const go = (v: View) => { setView(v); setTick((t) => t + 1); if (v !== 'whole') setSpin(false); };
  const text = caption(view, specs, tyres);
  const turn = (dir: number) => { const c = controls.current; if (c) { setSpin(false); c.setAzimuthalAngle(c.getAzimuthalAngle() + dir * 0.26); c.update(); } };

  return (
    <div className="relative">
      <div ref={box} className="relative h-[clamp(20rem,46svh,46rem)] sm:h-[clamp(21rem,60svh,46rem)] touch-pan-y" role="group" aria-label={`${name} in 3D, painted ${colour.name}`} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft') { turn(1); e.preventDefault(); } if (e.key === 'ArrowRight') { turn(-1); e.preventDefault(); } }}>
        <Image src={`/images/bikes/${slug}-hero.webp`} alt={`${name}, three-quarter view`} fill priority sizes="100vw" className={cx('object-contain p-[4%] transition-opacity duration-700', ready && !failed && 'opacity-0')} />
        {q && !failed && (
          <StageBoundary onFail={() => setFailed(true)}>
            <Canvas className={cx('!absolute inset-0 transition-opacity duration-700', ready ? 'opacity-100' : 'opacity-0')} dpr={q.dpr} frameloop={on ? 'always' : 'never'}
              gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05, powerPreference: 'high-performance' }} camera={{ position: VIEWS.whole.cam, fov: 32, near: 0.05, far: 40 }}>
              <Suspense fallback={null}>
                <Studio level={1.7} fill="#4a4238" />
                <Bike slug={slug} colour={colour} lite={q.lite} drive={drive} onReady={done} />
              </Suspense>
              <directionalLight position={[2.5, 4, 3]} intensity={2} color="#fff0d8" />
              <directionalLight position={[-2.5, 2.6, -3]} intensity={2.4} color="#ffd9a0" />
              <mesh rotation-x={-Math.PI / 2} position={[0.7, 0, 0]}><circleGeometry args={[2.1, 72]} /><meshStandardMaterial color="#2a231c" roughness={0.62} metalness={0.1} /></mesh>
              <mesh rotation-x={-Math.PI / 2} position={[0.7, 0.003, 0]}><ringGeometry args={[2.02, 2.035, 96]} /><meshBasicMaterial color="#a57c3b" toneMapped={false} /></mesh>
              <FloorShadow />
              <OrbitControls ref={controls} makeDefault enablePan={false} enableZoom={false} minPolarAngle={0.5} maxPolarAngle={1.5} rotateSpeed={0.75} autoRotateSpeed={1.6} enableDamping dampingFactor={0.07} onStart={() => setSpin(false)} />
              <CameraWork view={view} tick={tick} spin={spin} reduced={q.reduced} controls={controls} />
            </Canvas>
          </StageBoundary>
        )}
        {!ready && !failed && <p className="plate absolute inset-x-0 bottom-4 text-center text-[1.1rem] text-gold-pale motion-safe:animate-[breathe_1.6s_ease-in-out_infinite]">Wheeling out the 3D model</p>}
        {failed && <p className="plate absolute inset-x-0 bottom-4 text-center text-[1.1rem]">3D is not available on this device, so here is a still image instead.</p>}
        {text && <p key={view} className="rise plate absolute inset-x-4 bottom-4 text-center text-[1.25rem] text-gold-pale">{text}</p>}
      </div>
      <div className="shell flex flex-wrap items-center justify-center gap-x-1 gap-y-2 pt-2">
        {!failed && <>
          <div role="group" aria-label="Camera" className="no-bar flex max-w-full gap-1 overflow-x-auto">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => go(v)}
                className={cx('plate min-h-11 whitespace-nowrap rounded-[3px] px-3.5 text-[1.12rem]', view === v ? 'bg-paper text-ink' : 'hover:bg-night-raised')}>{VIEWS[v].label}</button>
            ))}
          </div>
          <span className="mx-2 h-6 w-px bg-night-line max-md:hidden" />
          <button type="button" aria-pressed={lamp} onClick={() => { play('lamp'); setLamp(!lamp); }} className={cx('plate flex min-h-11 items-center gap-2 rounded-[3px] px-3.5 text-[1.12rem]', lamp ? 'bg-gold text-night' : 'hover:bg-night-raised')}><Lamp />Headlamp</button>
          <button type="button" aria-pressed={spin} onClick={() => { if (view !== 'whole') go('whole'); setSpin(!spin); }} className={cx('plate flex min-h-11 items-center gap-2 rounded-[3px] px-3.5 text-[1.12rem]', spin ? 'bg-gold text-night' : 'hover:bg-night-raised')}><Turn />Turntable</button>
        </>}
        <EngineButton className={cx('plate flex min-h-11 items-center gap-2 rounded-[3px] px-3.5 text-[1.12rem]', running ? 'bg-gold text-night' : 'hover:bg-night-raised')} />
        <RevButton className="plate flex min-h-11 items-center gap-2 rounded-[3px] px-3.5 text-[1.12rem] enabled:hover:bg-night-raised" />
      </div>
    </div>
  );
}
