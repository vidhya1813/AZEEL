'use client';
import { createPortal, useFrame, type ThreeElements } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { persist } from '@/lib/persist';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Colour } from '@/lib/types';
import { pulse } from '../sound/player';

/** Mutable on purpose: animation code writes here every frame without re-rendering React. */
export interface Drive { lamp: number; speed: number; steer: number; /** Trembles with the engine you hear. */ runs: boolean }
export const still = (): Drive => ({ lamp: 0, speed: 0, steer: 0, runs: false });
export const modelUrl = (slug: string, lite: boolean) => `/models/${slug}${lite ? '.lite' : ''}.glb`;
/** All models share one loader, so it only has to learn to try again once. */
const taught = new WeakSet<object>();
export const patient = ((loader: { load: unknown }) => {
  if (taught.has(loader)) return;
  taught.add(loader);
  loader.load = persist((loader.load as Parameters<typeof persist>[0]).bind(loader));
}) as Parameters<typeof useGLTF>[3];

const METALLIC = new Set(['#C6A15B', '#C9A35A', '#D2AC63', '#C79A3F', '#D9B25F', '#B9914A', '#C99F4C']);
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const q = new THREE.Quaternion();
type Mat = THREE.MeshPhysicalMaterial;

/** Same recipe as the Blender materials, so the live model and the printed images agree. */
function targets(c: Colour) {
  const black = c.engine === 'black', coat = c.matte ? 0 : 1, rough = c.matte ? 0.58 : 0.28;
  return {
    Paint: { color: c.tank, roughness: rough, metalness: 0, clearcoat: coat },
    Panel: { color: c.panel, roughness: rough, metalness: 0, clearcoat: coat },
    Stripe: { color: c.stripe, roughness: 0.3, metalness: METALLIC.has(c.stripe.toUpperCase()) ? 0.55 : 0 },
    Case: { color: black ? '#1B1B1D' : '#A5A29A', roughness: black ? 0.4 : 0.3, metalness: black ? 0.6 : 1 },
    Fin: { color: black ? '#161618' : '#8F8C85', roughness: black ? 0.48 : 0.44, metalness: black ? 0.5 : 1 },
  } as Record<string, { color: string; roughness: number; metalness: number; clearcoat?: number }>;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,238,205,1)'); r.addColorStop(0.12, 'rgba(255,220,165,.75)'); r.addColorStop(0.4, 'rgba(255,190,110,.18)'); r.addColorStop(1, 'rgba(255,170,80,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
let glow: THREE.CanvasTexture | undefined;

const beamMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0 } },
  vertexShader: 'varying float d; varying vec3 n; varying vec3 v; void main(){ d = uv.y; vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  // Fades with distance from the lamp and toward the silhouette, so the cone reads as dusty air and not as a surface.
  fragmentShader: 'uniform float power; varying float d; varying vec3 n; varying vec3 v; void main(){ float edge = pow(abs(dot(normalize(n), normalize(v))), 2.4); gl_FragColor = vec4(vec3(1.,.83,.58) * power, pow(d, 2.6) * edge * .30 * power); }',
});

interface BikeProps extends Omit<ThreeElements['group'], 'ref'> {
  slug: string; colour: Colour; lite: boolean; drive?: Drive; shadows?: boolean; lampLight?: boolean; onReady?: () => void;
}

export function Bike({ slug, colour, lite, drive, shadows = false, lampLight = true, onReady, ...group }: BikeProps) {
  const { scene } = useGLTF(modelUrl(slug, lite), false, true, patient);
  const own = useRef(still());
  const d = drive ?? own.current;

  const rig = useMemo(() => {
    const root = scene.clone(true), mats = new Map<string, Mat>();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as Mat;
      let own = mats.get(src.name);
      if (!own) { own = src.clone(); mats.set(src.name, own); }
      m.material = own;
      const clear = src.name === 'Glass' || src.name === 'Amber';
      m.castShadow = shadows && !clear; m.receiveShadow = shadows && !clear;
    });
    const node = (n: string) => root.getObjectByName(n)!;
    const steer = node('Steer'), front = node('FrontWheel'), rear = node('RearWheel');
    const forward = new THREE.Vector3(1, -0.05, 0).applyQuaternion(steer.quaternion.clone().invert());
    return { root, mats, steer, front, rear, forward, lamp: node('HeadlightAnchor').position.clone(), base: { steer: steer.quaternion.clone(), front: front.quaternion.clone(), rear: rear.quaternion.clone() } };
  }, [scene, shadows]);

  const goal = useMemo(() => Object.entries(targets(colour)).map(([name, t]) => ({ mat: rig.mats.get(name), ...t, color: new THREE.Color(t.color) })), [colour, rig]);
  const painted = useRef<object | null>(null);
  useEffect(() => {
    // First paint of a new model is immediate. Later colour changes blend.
    if (painted.current === rig) return;
    painted.current = rig;
    for (const g of goal) if (g.mat) { g.mat.color.copy(g.color); g.mat.roughness = g.roughness; g.mat.metalness = g.metalness; if (g.clearcoat !== undefined) g.mat.clearcoat = g.clearcoat; }
    onReady?.();
  }, [rig, goal, onReady]);
  useEffect(() => () => { rig.mats.forEach((m) => m.dispose()); }, [rig]);

  const spot = useRef<THREE.SpotLight>(null), sprite = useRef<THREE.Sprite>(null), angle = useRef(0), lit = useRef(0), beat = useRef(0);
  const beam = useMemo(beamMaterial, []);
  const aim = useMemo(() => new THREE.Object3D(), []);
  const map = useMemo(() => (glow ??= glowTexture()), []);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), k = 1 - Math.exp(-dt * 5);
    for (const g of goal) if (g.mat) {
      g.mat.color.lerp(g.color, k); g.mat.roughness += (g.roughness - g.mat.roughness) * k; g.mat.metalness += (g.metalness - g.mat.metalness) * k;
      if (g.clearcoat !== undefined) g.mat.clearcoat += (g.clearcoat - g.mat.clearcoat) * k;
    }
    angle.current -= d.speed * dt;
    rig.front.quaternion.copy(rig.base.front).multiply(q.setFromAxisAngle(Z, angle.current));
    rig.rear.quaternion.copy(rig.base.rear).multiply(q.setFromAxisAngle(Z, angle.current));
    // A big single rocks the whole motorcycle at idle and smooths out as it spins up.
    const rpm = d.runs ? pulse.rpm : 0, shake = rpm > 60 ? Math.min(1, 1000 / rpm) : 0;
    beat.current += (rpm / 60) * Math.PI * dt;
    rig.root.position.y = Math.sin(beat.current) * 0.0013 * shake;
    rig.steer.quaternion.copy(rig.base.steer).multiply(q.setFromAxisAngle(Y, d.steer + Math.sin(beat.current + 1) * 0.0035 * shake));
    // A filament does not switch on instantly.
    lit.current += (d.lamp - lit.current) * (1 - Math.exp(-dt * 9));
    const p = lit.current;
    const g = rig.mats.get('HeadlightGlow'); if (g) g.emissiveIntensity = 0.12 + p * 7;
    if (spot.current) spot.current.intensity = p * 55;
    if (sprite.current) { sprite.current.material.opacity = p * 0.85; sprite.current.visible = p > 0.01; }
    beam.uniforms.power.value = p;
  });

  const length = 5, dir = rig.forward;
  const conePos = rig.lamp.clone().addScaledVector(dir, length / 2 + 0.05);
  const coneQuat = new THREE.Quaternion().setFromUnitVectors(Y, dir.clone().negate());
  aim.position.copy(rig.lamp).addScaledVector(dir, 6);

  return (
    <group {...group} dispose={null}>
      <primitive object={rig.root} />
      {createPortal(
        <>
          {lampLight && <><primitive object={aim} /><spotLight ref={spot} position={rig.lamp.clone().addScaledVector(dir, 0.06)} target={aim} color="#ffdca6" angle={0.42} penumbra={0.75} distance={14} decay={1.6} intensity={0} /></>}
          <sprite ref={sprite} position={rig.lamp.clone().addScaledVector(dir, 0.05)} scale={0.95}><spriteMaterial map={map} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0} toneMapped={false} /></sprite>
          <mesh position={conePos} quaternion={coneQuat} material={beam}><coneGeometry args={[1.35, length, 40, 1, true]} /></mesh>
        </>, rig.steer)}
    </group>
  );
}
