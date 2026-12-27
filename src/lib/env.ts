import 'server-only';

const e = process.env;
const on = (v?: string) => v === '1' || v === 'true';

export const env = {
  production: e.NODE_ENV === 'production',
  /** `POSTGRES_URL` is the name Supabase's own Vercel integration fills in. */
  databaseUrl: e.DATABASE_URL || e.POSTGRES_URL || null,
  supabaseUrl: e.NEXT_PUBLIC_SUPABASE_URL || null,
  supabaseKey: e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || null,
  siteUrl: (e.NEXT_PUBLIC_SITE_URL || (e.VERCEL_PROJECT_PRODUCTION_URL ? `https://${e.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')).replace(/\/$/, ''),
  adminEmails: (e.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  /** Lets a production build run on the file-based local database, for trying it out on one machine. */
  allowLocalInProduction: on(e.AZEEL_LOCAL_MODE),
  paymentProvider: e.PAYMENT_PROVIDER === 'razorpay' ? ('razorpay' as const) : ('demo' as const),
  razorpayKeyId: e.RAZORPAY_KEY_ID || null,
  razorpayKeySecret: e.RAZORPAY_KEY_SECRET || null,
  razorpayWebhookSecret: e.RAZORPAY_WEBHOOK_SECRET || null,
  /** Stays off until a written dealer authorisation exists. Without it no real money is ever requested. */
  commerceAuthorised: on(e.COMMERCE_AUTHORISED),
  /** Shown on the privacy page for people who want their data corrected or removed. */
  contactEmail: e.CONTACT_EMAIL || null,
  companionOffline: on(e.COMPANION_OFFLINE),
};

export const supabaseReady = Boolean(env.databaseUrl && env.supabaseUrl && env.supabaseKey);

/** Local mode: a Postgres engine in this process and local accounts. Never the silent fallback for a deployed site. */
export const localMode = !supabaseReady;

export function assertRunnable() {
  if (localMode && env.production && !env.allowLocalInProduction) {
    throw new Error(
      'AZEEL has no database configured. Set DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see README), ' +
      'or set AZEEL_LOCAL_MODE=1 to try the production build on this machine.',
    );
  }
}
