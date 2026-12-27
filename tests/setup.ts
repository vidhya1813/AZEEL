import { readFile } from 'node:fs/promises';
import { inject, vi } from 'vitest';
import { localDriver } from '@/lib/db';

// Next's cache only exists inside a running server. Without it every read goes to the database, which is what tests want.
vi.mock('next/cache', () => ({ unstable_cache: (f: unknown) => f, updateTag: vi.fn(), revalidateTag: vi.fn(), refresh: vi.fn() }));

type Driver = Awaited<ReturnType<typeof localDriver>>;
/** The seeded database that global.ts built once for the whole run. */
export const seeded = async () => new Blob([await readFile(inject('seededDb'))]);
/** Gives the app its own in-memory copy, so tests never touch .data/ or each other. */
export async function memoryDb(): Promise<Driver> {
  const db = await localDriver(undefined, await seeded());
  (globalThis as { __azeelDb?: Promise<Driver> }).__azeelDb = Promise.resolve(db);
  return db;
}
export const person = async (db: Driver, email: string, role: 'customer' | 'admin' = 'customer') => {
  const { id } = (await db.tx('service', (t) => t.one<{ id: string }>(`insert into auth.users (email, encrypted_password, raw_user_meta_data) values ($1, 'x', '{"full_name":"Test Rider"}') returning id`, [email])))!;
  if (role === 'admin') await db.tx('service', (t) => t.q(`update profiles set role = 'admin' where id = $1`, [id]));
  return { id, email, fullName: 'Test Rider', phone: null, city: null, role } as const;
};
/** A Madurai sales showroom from the real directory. */
export const DEALER = '9110045930';
