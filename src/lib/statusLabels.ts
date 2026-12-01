import type { StatusTone } from '../components/ui/StatusBadge';
import type { Order } from '../types';

/** Display-only words and colours for statuses shown in the account workspace (Batch 4).
 *  They never decide anything: the server's status is the truth. */

const ORDER: Record<string, [string, StatusTone]> = {
  pending: ['Pending', 'pending'],
  confirmed: ['Confirmed', 'info'],
  processing: ['Processing', 'info'],
  shipped: ['Shipped', 'info'],
  delivered: ['Delivered', 'success'],
  cancelled: ['Cancelled', 'neutral'],
};
export function orderStatus(status: string | null | undefined): { label: string; tone: StatusTone } {
  const hit = status ? ORDER[status] : undefined;
  return hit ? { label: hit[0], tone: hit[1] } : { label: status || '—', tone: 'neutral' };
}

const PAYMENT: Record<string, [string, StatusTone]> = {
  PENDING: ['Payment pending', 'pending'],
  INITIATED: ['Checkout started', 'pending'],
  SUCCESS: ['Paid', 'success'],
  FAILED: ['Payment failed', 'danger'],
  ABANDONED: ['Payment not completed', 'danger'],
  REVERSED: ['Payment reversed', 'danger'],
  REFUND_PENDING: ['Refund pending', 'pending'],
  PARTIALLY_REFUNDED: ['Partly refunded', 'info'],
  REFUNDED: ['Refunded', 'neutral'],
};
export function paymentStatus(order: Pick<Order, 'paymentStatus' | 'status'>): { label: string; tone: StatusTone } {
  const hit = order.paymentStatus ? PAYMENT[order.paymentStatus] : undefined;
  if (hit) return { label: hit[0], tone: hit[1] };
  if (order.status === 'cancelled') return { label: 'No payment', tone: 'neutral' };
  return { label: 'Not paid yet', tone: 'pending' };
}

const BOOKING: Record<string, [string, StatusTone]> = {
  requested: ['Awaiting reply', 'pending'],
  quote_sent: ['Quote sent', 'pending'],
  quote_rejected: ['Quote declined', 'neutral'],
  accepted: ['Accepted', 'success'],
  declined: ['Declined', 'neutral'],
  paid: ['Paid', 'success'],
  in_progress: ['In progress', 'info'],
  completed: ['Completed', 'success'],
  cancelled: ['Cancelled', 'neutral'],
};
export function bookingStatus(status: string): { label: string; tone: StatusTone } {
  const hit = BOOKING[status];
  return hit ? { label: hit[0], tone: hit[1] } : { label: status.replaceAll('_', ' '), tone: 'neutral' };
}

/** Shipment status words (seller and buyer views). */
const SHIPMENT: Record<string, [string, StatusTone]> = {
  AWAITING_SELLER_PREPARATION: ['Being prepared', 'pending'],
  READY_FOR_PICKUP: ['Ready for pickup', 'info'],
  IN_TRANSIT: ['On the way', 'info'],
  DELIVERED: ['Delivered', 'success'],
  DELIVERY_EXCEPTION: ['Delivery problem', 'danger'],
};
export function shipmentStatus(status: string): { label: string; tone: StatusTone } {
  const hit = SHIPMENT[status];
  if (hit) return { label: hit[0], tone: hit[1] };
  const words = status.toLowerCase().replaceAll('_', ' ');
  return { label: words.charAt(0).toUpperCase() + words.slice(1), tone: 'neutral' };
}
