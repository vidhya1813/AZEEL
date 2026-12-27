import type { OrderStatus, PaymentStatus, RequestStatus, StockStatus } from '@/lib/types';

export const ORDER_STEPS: { id: OrderStatus; label: string; note: string }[] = [
  { id: 'placed', label: 'Booking placed', note: 'We have your booking request.' },
  { id: 'dealer_contacted', label: 'Dealer contacted', note: 'The showroom has been asked to confirm stock and price.' },
  { id: 'confirmed', label: 'Confirmed by dealer', note: 'The showroom has agreed the motorcycle, colour and price.' },
  { id: 'allocated', label: 'Motorcycle allocated', note: 'A specific motorcycle is set aside for you.' },
  { id: 'ready', label: 'Ready for delivery', note: 'Registered, inspected and waiting for you.' },
  { id: 'delivered', label: 'Delivered', note: 'Enjoy the road.' },
];
export const orderLabel = (s: OrderStatus) => (s === 'cancelled' ? 'Cancelled' : ORDER_STEPS.find((x) => x.id === s)!.label);

/** Which status may follow which. Anything not yet delivered can be cancelled. */
export function canMove(from: OrderStatus, to: OrderStatus) {
  if (from === 'cancelled' || from === 'delivered' || from === to) return false;
  if (to === 'cancelled') return true;
  const order = ORDER_STEPS.map((s) => s.id);
  return order.indexOf(to) === order.indexOf(from) + 1;
}
export const nextStatuses = (from: OrderStatus) => ([...ORDER_STEPS.map((s) => s.id), 'cancelled'] as OrderStatus[]).filter((to) => canMove(from, to));

export const paymentLabel: Record<PaymentStatus, string> = {
  pending: 'Payment not completed', demo: 'Demonstration, no money taken', authorised: 'Payment authorised', paid: 'Deposit paid', failed: 'Payment failed', refunded: 'Deposit refunded',
};
export const requestLabel: Record<RequestStatus, string> = {
  requested: 'Waiting for the dealer', confirmed: 'Confirmed by dealer', completed: 'Completed', declined: 'Declined by dealer', cancelled: 'Cancelled',
};
export const stockLabel: Record<StockStatus, string> = { in_stock: 'In stock', on_order: 'Can be ordered', not_available: 'Not available' };
