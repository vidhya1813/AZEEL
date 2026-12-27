import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';

const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export const sign = (body: string, secret: string) => createHmac('sha256', secret).update(body).digest('hex');

export const razorpayReady = () => Boolean(env.razorpayKeyId && env.razorpayKeySecret && env.razorpayWebhookSecret);

/** Creates the order on Razorpay's side. The amount always comes from our database, never from the browser. */
export async function createRazorpayOrder(amountRupees: number, receipt: string): Promise<string> {
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { 'content-type': 'application/json', authorization: `Basic ${Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64')}` },
    body: JSON.stringify({ amount: amountRupees * 100, currency: 'INR', receipt }),
  });
  if (!res.ok) throw new Error(`Razorpay refused the order (${res.status})`);
  return ((await res.json()) as { id: string }).id;
}
export const checkoutSignatureOk = (orderId: string, paymentId: string, signature: string, secret = env.razorpayKeySecret!) => same(sign(`${orderId}|${paymentId}`, secret), signature);
export const webhookSignatureOk = (rawBody: string, signature: string, secret = env.razorpayWebhookSecret!) => same(sign(rawBody, secret), signature);
