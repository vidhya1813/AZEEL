import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/auth';
import { supabase } from '@/lib/auth/supabase';
import { localMode } from '@/lib/env';

/** Where the link in Supabase's confirmation email lands. Handles both the code and the token-hash form. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams, to = (p: string) => NextResponse.redirect(new URL(p, request.nextUrl.origin));
  if (localMode) return to('/sign-in');
  const client = await supabase(), code = q.get('code'), hash = q.get('token_hash'), type = q.get('type') as EmailOtpType | null;
  const { error } = code ? await client.auth.exchangeCodeForSession(code) : hash && type ? await client.auth.verifyOtp({ type, token_hash: hash }) : { error: new Error('missing') };
  return to(error ? '/sign-in?notice=link' : safeNext(q.get('next')));
}
