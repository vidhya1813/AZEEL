export interface Specs {
  engine: string | null; cc: number; power: string | null; powerBhp: number | null; torque: string | null; torqueNm: number | null;
  cylinders: number; gearbox: string | null; compression: string | null; bore?: string | null; wheelbase: number | null; clearance: number | null;
  seat: number | null; kerb: number | null; fuel: number | null; front: string | null; rear: string | null; abs: string | null;
  suspF: string | null; suspR: string | null;
}
export interface Colour { id: string; name: string; tank: string; panel: string; stripe: string; matte: boolean; engine: 'silver' | 'black' }
export interface Motorcycle {
  slug: string; name: string; family: string; headline: string; tagline: string; story: string;
  priceLow: number | null; priceHigh: number | null; priceBasis: string; priceSourceUrl: string; priceCapturedAt: string; priceNote: string | null;
  specs: Specs; tyres: [number, number, number][]; tyresListed: boolean; uses: string[]; featured: boolean; active: boolean; colours: Colour[];
}
export type StockStatus = 'in_stock' | 'on_order' | 'not_available';
export interface Dealer {
  id: string; name: string; type: 'sales' | 'service' | 'spares'; city: string; area: string; address: string; pincode: string | null;
  lat: number | null; lng: number | null; phone: string | null; hours: ([string, string] | null)[] | null;
  sourceUrl: string; mapUrl: string | null; capturedAt: string; active: boolean; paymentsAuthorised: boolean;
}
/** `verified` rows come from a named person and expire. `demo` rows are invented and only exist while demo mode is on. */
export interface Stock {
  kind: 'verified' | 'demo'; dealerId: string; slug: string; colourId: string; status: StockStatus;
  deliveryMinDays: number | null; deliveryMaxDays: number | null; testRide: boolean | null;
  exShowroom: number | null; source: string | null; verifiedAt: string | null;
}
export type OrderStatus = 'placed' | 'dealer_contacted' | 'confirmed' | 'allocated' | 'ready' | 'delivered' | 'cancelled';
export type PaymentStatus = 'pending' | 'demo' | 'authorised' | 'paid' | 'failed' | 'refunded';
export type RequestStatus = 'requested' | 'confirmed' | 'completed' | 'declined' | 'cancelled';
export interface OrderItem {
  slug: string; name: string; colourId: string; colourName: string; priceLow: number | null; priceHigh: number | null;
  priceCapturedAt: string | null; onRoadLow: number | null; onRoadHigh: number | null;
}
export interface Order {
  id: string; number: string; status: OrderStatus; paymentStatus: PaymentStatus; isDemo: boolean; deposit: number; createdAt: string;
  contact: { fullName: string; phone: string; email: string; city: string };
  dealer: { id: string; name: string; city: string; phone: string | null; address: string; sourceUrl: string };
  items: OrderItem[]; events: { status: OrderStatus; note: string; at: string }[];
}
export interface User { id: string; email: string; fullName: string; phone: string | null; city: string | null; role: 'customer' | 'admin' }
export interface OnRoadRules {
  effective: string; lifeTax: { upTo: number | null; rate: number }[]; thirdParty5yr: { upToCc: number | null; premium: number }[];
  ownDamageRate: [number, number]; personalAccident: number; gstOnInsurance: number; registration: [number, number]; handling: [number, number];
}
export interface SiteSettings { demoMode: boolean; bookingDeposit: number; onRoad: OnRoadRules }
