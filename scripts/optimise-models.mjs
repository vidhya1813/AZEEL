#!/usr/bin/env node
/**
 * blender/out/<slug>.glb -> public/models/<slug>.glb (full detail) and <slug>.lite.glb (phones, showroom floor).
 * Meshopt-compressed. Node and material names survive, because the site recolours, steers and spins by name.
 *   node scripts/optimise-models.mjs [slug ...]
 */
import { readdir, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = path.join(root, 'blender/out'), out = path.join(root, 'public/models');
await Promise.all([mkdir(out, { recursive: true }), MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const tris = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);
const only = process.argv.slice(2);
const files = (await readdir(src)).filter((f) => f.endsWith('.glb') && (!only.length || only.includes(f.slice(0, -4))));
for (const f of files) {
  const report = [];
  for (const [suffix, ratio, error] of [['', 0.62, 0.0004], ['.lite', 0.16, 0.004]]) {
    const doc = await io.read(path.join(src, f));
    await doc.transform(dedup(), prune({ keepLeaves: true }), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: false }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
    const target = path.join(out, f.replace('.glb', `${suffix}.glb`));
    await io.write(target, doc);
    report.push(`${Math.round(tris(doc) / 1000)}k tris ${Math.round((await stat(target)).size / 1024)} KB`);
  }
  console.log(f.padEnd(26), report.join('   lite '));
}
