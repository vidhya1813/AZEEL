'use client';
import { Environment, Lightformer } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';

/** Softboxes built in code. No image is downloaded, and chrome gets clean bars of light to reflect. */
export function Studio({ level = 1, warm = false, fill = '#0b0907' }: { level?: number; warm?: boolean; fill?: string }) {
  const key = warm ? '#ffe2b8' : '#fff4e2';
  return (
    <Environment resolution={256} frames={1} environmentIntensity={level}>
      <color attach="background" args={[fill]} />
      <Lightformer form="rect" intensity={3.6} color={key} position={[0.6, 4, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 1.6, 1]} />
      <Lightformer form="rect" intensity={2.4} color={key} position={[-1, 1.8, 5]} rotation={[0, Math.PI, 0]} scale={[7, 0.8, 1]} />
      <Lightformer form="rect" intensity={1.3} color="#ffd9a0" position={[5.5, 1.6, 1.5]} rotation={[0, -Math.PI / 2, 0]} scale={[3, 2.2, 1]} />
      <Lightformer form="rect" intensity={1.1} color="#dfe6ee" position={[-5.5, 1.6, -1]} rotation={[0, Math.PI / 2, 0]} scale={[3, 2.2, 1]} />
      <Lightformer form="rect" intensity={1.6} color={key} position={[0, 1.4, -5]} scale={[7, 0.5, 1]} />
    </Environment>
  );
}

/** A soft dark pool under the tyres. Costs one transparent quad instead of a shadow pass. */
export function FloorShadow({ x = 0.7, opacity = 0.75, length = 2.7 }: { x?: number; opacity?: number; length?: number }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d')!;
    const blob = (cx: number, rx: number, ry: number, a: number) => {
      g.save(); g.translate(cx, 64); g.scale(rx, ry);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(0,0,0,${a})`); r.addColorStop(0.55, `rgba(0,0,0,${a * 0.45})`); r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore();
    };
    blob(128, 126, 46, 0.72); blob(62, 34, 13, 0.95); blob(194, 34, 13, 0.95);
    return new THREE.CanvasTexture(c);
  }, []);
  return <mesh rotation-x={-Math.PI / 2} position={[x, 0.004, 0]}><planeGeometry args={[length, 1.3]} /><meshBasicMaterial map={map} transparent opacity={opacity} depthWrite={false} toneMapped={false} /></mesh>;
}
