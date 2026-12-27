import 'server-only';
import { requireAdmin } from '@/lib/auth';
import { asUser, type Tx } from '@/lib/db';

/** Every admin page reads through here: the page guard first, then the database's own check. */
export async function adminRead<T>(work: (t: Tx) => Promise<T>): Promise<T> {
  const me = await requireAdmin();
  return asUser(me.id, work);
}
