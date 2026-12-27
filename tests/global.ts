import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { TestProject } from 'vitest/node';

declare module 'vitest' { export interface ProvidedContext { seededDb: string } }

/** Runs every migration and seed once. Each test file then starts from a copy instead of repeating the work. */
export default async function setup(project: TestProject) {
  const { openLocal } = await import('../src/lib/db/index');
  const db = await openLocal(), dir = await mkdtemp(path.join(tmpdir(), 'azeel-test-')), file = path.join(dir, 'seeded.tar');
  await writeFile(file, Buffer.from(await (await db.dumpDataDir('none')).arrayBuffer()));
  await db.close();
  project.provide('seededDb', file);
  return () => rm(dir, { recursive: true, force: true });
}
