'use client';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/** The same scatter on every visit. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Motes hanging in the headlamp's cone. They only exist while there is light to show them. */
export function Dust({ power, count = 320 }: { power: () => number; count?: number }) {
  const { shape, paint } = useMemo(() => {
    const r = dice(11), at = new Float32Array(count * 3), own = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const d = 0.15 + Math.pow(r(), 0.7) * 3.6, a = r() * Math.PI * 2, w = Math.sqrt(r()) * d * 0.27;
      at.set([1.32 + d, 0.8 - d * 0.04 + Math.sin(a) * w, Math.cos(a) * w], i * 3); own.set([r(), 0.4 + r()], i * 2);
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(at, 3)); shape.setAttribute('own', new THREE.BufferAttribute(own, 2));
    const paint = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, p: { value: 0 } },
      vertexShader: 'attribute vec2 own; uniform float t; varying float a; void main(){ vec3 q = position; float f = t * .05 * own.y + own.x * 9.; q += vec3(sin(f * 1.7) * .16, sin(f * 2.3 + own.x * 5.) * .12, cos(f * 1.3) * .14); vec4 v = modelViewMatrix * vec4(q, 1.); a = (.35 + .65 * sin(f * 6. + own.x * 40.)) * smoothstep(5.2, 1.5, position.x); gl_PointSize = own.y * 11. / -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform float p; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .88, .66, smoothstep(.5, 0., d) * max(a, 0.) * p); }',
    });
    return { shape, paint };
  }, [count]);
  useFrame((_, dt) => { paint.uniforms.t.value += Math.min(dt, 0.05) * 3; paint.uniforms.p.value = power() * 0.9; });
  return <points geometry={shape} material={paint} frustumCulled={false} />;
}

const LINES = 54;
/** The night going past: thin lines of light, and a street lamp now and then that slides over the tank and chrome. */
export function Rush({ ride }: { ride: () => { road: number; speed: number; post: number } }) {
  const lines = useRef<THREE.InstancedMesh>(null), bulb = useRef<THREE.Sprite>(null);
  const seat = useMemo(() => { const r = dice(5); return Array.from({ length: LINES }, () => ({ x: -9 + r() * 18, y: 0.03 + Math.pow(r(), 1.5) * 2.6, z: -1.4 - r() * 4.2, len: 0.5 + r() * 1.7, w: 0.35 + r() * 0.65, v: 0.75 + r() * 0.6 })); }, []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const map = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,236,200,1)'); r.addColorStop(0.2, 'rgba(255,205,130,.6)'); r.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  useFrame((_, raw) => {
    const now = ride(), { road, speed } = now, dt = Math.min(raw, 0.05), go = speed * 0.33 * dt, mesh = lines.current;
    if (!mesh || !bulb.current) return;
    mesh.visible = road > 0.01; bulb.current.visible = road > 0.05;
    now.post -= go * 1.05; if (now.post < -8) now.post += 17;
    bulb.current.position.x = now.post; bulb.current.material.opacity = road * 0.9;
    if (!mesh.visible) return;
    seat.forEach((s, i) => { s.x -= go * s.v * 1.7; if (s.x < -9) s.x += 18; m.makeScale(s.len * (0.25 + speed / 26), 0.011 * s.w, 1); m.setPosition(s.x, s.y, s.z); mesh.setMatrixAt(i, m); });
    mesh.instanceMatrix.needsUpdate = true;
    (mesh.material as THREE.MeshBasicMaterial).opacity = road * 0.42;
  });
  return (
    <>
      <instancedMesh ref={lines} args={[undefined, undefined, LINES]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial color="#ffd79a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} /></instancedMesh>
      <sprite ref={bulb} position={[9, 2.9, -1.5]} scale={1.5}><spriteMaterial map={map} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
    </>
  );
}
