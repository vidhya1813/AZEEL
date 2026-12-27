import { recordPayment, recordRefund } from '@/lib/commerce/orders';
import { razorpayReady, webhookSignatureOk } from '@/lib/commerce/razorpay';

/** Razorpay calls this after a payment, so a booking is marked paid even if the buyer closed the tab. */
export async function POST(request: Request) {
  if (!razorpayReady()) return new Response('Not configured', { status: 404 });
  const raw = await request.text();
  if (raw.length > 100_000 || !webhookSignatureOk(raw, request.headers.get('x-razorpay-signature') ?? '')) return new Response('Bad signature', { status: 400 });
  const event = JSON.parse(raw) as { event: string; payload?: { payment?: { entity?: { id: string; order_id: string; amount: number; amount_refunded?: number } }; refund?: { entity?: { payment_id: string } } } };
  const p = event.payload?.payment?.entity;
  if (event.event === 'payment.captured' && p?.order_id) await recordPayment(p.order_id, p.id, p.amount);
  // A part refund leaves the deposit standing, so only a full one changes the booking.
  const back = event.payload?.refund?.entity?.payment_id;
  if (event.event === 'refund.processed' && back && p && (p.amount_refunded ?? 0) >= p.amount) await recordRefund(back);
  return new Response('ok');
}
