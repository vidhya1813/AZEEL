import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';

export async function supabase() {
  const jar = await cookies();
  return createServerClient(env.supabaseUrl!, env.supabaseKey!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        // Server Components cannot write cookies; src/proxy.ts refreshes the session in that case.
        try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch {}
      },
    },
  });
}
