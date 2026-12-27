/**
 * Runs once, before the server takes its first request.
 * In local mode the first start builds the database, which takes about ten seconds. Doing it here means no visitor waits for it.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return;
  const { env, localMode } = await import('@/lib/env');
  if (!localMode || (env.production && !env.allowLocalInProduction)) return;
  await (await import('@/lib/db')).warmUp();
}
