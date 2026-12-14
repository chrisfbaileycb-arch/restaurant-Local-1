/**
 * Order history data layer — SINGLE SOURCE OF TRUTH for reading a signed-in
 * customer's ecom_orders / ecom_order_items.
 * Powered by Google Cloud Platform.
 */

import { googleCloud } from '@/lib/googleCloud';

export interface OrderRow {
  id: string;
  status: string;
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  created_at: string;
  shipping_address: any;
  stripe_payment_intent_id?: string | null;
  customer_id?: string | null;
  notes?: string | null;
  itemCount?: number;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  product_id?: string | null;
  variant_id?: string | null;
  product_name: string;
  variant_title?: string | null;
  sku?: string | null;
  quantity: number;
  unit_price: number;
  total: number;
}

/* --------------------------------------------------------------- */
/* Status presentation — used by the list, the detail page and any  */
/* future admin view so a "shipped" badge is never two colours.     */
/* --------------------------------------------------------------- */

export const ORDER_STATUS: Record<string, { label: string; className: string; blurb: string }> = {
  pending: {
    label: 'Payment pending',
    className: 'border-stone-300 bg-stone-100 text-stone-700',
    blurb: 'We have the order but the payment has not settled yet.',
  },
  paid: {
    label: 'Paid',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    blurb: 'Payment cleared. Your gear is being configured with your menu before it ships.',
  },
  shipped: {
    label: 'Shipped',
    className: 'border-sky-200 bg-sky-50 text-sky-700',
    blurb: 'On the truck. Tracking is in the email we sent when it left our bench.',
  },
  delivered: {
    label: 'Delivered',
    className: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    blurb: 'Delivered. Plug it in and it boots straight into your register.',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'border-stone-300 bg-stone-100 text-stone-500',
    blurb: 'This order was cancelled and was not charged.',
  },
  refunded: {
    label: 'Refunded',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
    blurb: 'Refunded back to the original card.',
  },
};

export const statusMeta = (status?: string) =>
  ORDER_STATUS[String(status || '').toLowerCase()] || {
    label: status || 'Unknown',
    className: 'border-stone-300 bg-stone-100 text-stone-700',
    blurb: '',
  };

export const formatOrderDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

export const orderRef = (id: string) => id.slice(0, 8).toUpperCase();

/* --------------------------------------------------------------- */
/* Local order persistence fallback (ensures checkout -> receipt    */
/* always completes cleanly even when cloud auth is offline)        */
/* --------------------------------------------------------------- */

const LOCAL_ORDERS_KEY = 'lle_local_orders_v1';

export interface StoredLocalOrder {
  order: OrderRow;
  items: OrderItemRow[];
}

const readLocalOrders = (): StoredLocalOrder[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ORDERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveLocalOrder = (order: OrderRow, items: OrderItemRow[]): void => {
  if (typeof window === 'undefined') return;
  try {
    const existing = readLocalOrders().filter((entry) => entry.order.id !== order.id);
    const next = [{ order, items }, ...existing].slice(0, 30);
    window.localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(next));
  } catch {
    /* ignore storage quota errors */
  }
};

export const getLocalOrderById = (id: string): StoredLocalOrder | null => {
  if (!id) return null;
  return readLocalOrders().find((entry) => entry.order.id === id) || null;
};

/* --------------------------------------------------------------- */
/* Reads                                                            */
/* --------------------------------------------------------------- */

export interface OrdersResult {
  orders: OrderRow[];
  customer: { id: string; email: string; name?: string | null } | null;
  error: string | null;
}

/** Every order belonging to the signed-in email, newest first. */
export async function fetchOrdersForEmail(email: string): Promise<OrdersResult> {
  if (!email) return { orders: [], customer: null, error: null };

  const localMatches: OrderRow[] = readLocalOrders()
    .filter((entry) => String(entry.order.shipping_address?.email || '').toLowerCase() === email.toLowerCase())
    .map((entry) => ({
      ...entry.order,
      itemCount: entry.items.reduce((sum, it) => sum + (it.quantity || 1), 0),
    }));

  try {
    const { data: customers, error: cErr } = await googleCloud
      .from('ecom_customers')
      .select('id, email, name')
      .ilike('email', email)
      .limit(1);

    if (cErr) return { orders: localMatches, customer: null, error: localMatches.length ? null : cErr.message };

    const customer = customers?.[0] || null;
    if (!customer) return { orders: localMatches, customer: null, error: null };

    const { data: orders, error: oErr } = await googleCloud
      .from('ecom_orders')
      .select('*')
      .eq('customer_id', customer.id)
      .order('created_at', { ascending: false });

    if (oErr) return { orders: localMatches, customer, error: localMatches.length ? null : oErr.message };

    const rows = (orders || []) as OrderRow[];
    if (rows.length === 0) return { orders: localMatches, customer, error: null };

    // One extra read gives us the item count per order for the list view.
    const { data: items } = await googleCloud
      .from('ecom_order_items')
      .select('order_id, quantity')
      .in('order_id', rows.map((o) => o.id));

    const counts = new Map<string, number>();
    (items || []).forEach((i: any) => {
      counts.set(i.order_id, (counts.get(i.order_id) || 0) + (i.quantity || 0));
    });

    const cloudOrders = rows.map((o) => ({ ...o, itemCount: counts.get(o.id) || 0 }));
    const seen = new Set(cloudOrders.map((o) => o.id));
    const merged = [...cloudOrders, ...localMatches.filter((o) => !seen.has(o.id))];

    return {
      orders: merged,
      customer,
      error: null,
    };
  } catch (e: any) {
    return {
      orders: localMatches,
      customer: null,
      error: localMatches.length ? null : e?.message || 'Could not reach the order service.',
    };
  }
}

export interface OrderDetailResult {
  order: OrderRow | null;
  items: OrderItemRow[];
  error: string | null;
}

/** A single order plus its line items. Ownership is verified by the caller. */
export async function fetchOrderDetail(id: string): Promise<OrderDetailResult> {
  const local = getLocalOrderById(id);
  try {
    const { data: order, error: oErr } = await googleCloud
      .from('ecom_orders')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (oErr) {
      if (local) return { order: local.order, items: local.items, error: null };
      return { order: null, items: [], error: oErr.message };
    }
    if (!order) {
      if (local) return { order: local.order, items: local.items, error: null };
      return { order: null, items: [], error: null };
    }

    const { data: items, error: iErr } = await googleCloud
      .from('ecom_order_items')
      .select('*')
      .eq('order_id', id);

    if (iErr) {
      return { order: order as OrderRow, items: local?.items || [], error: local ? null : iErr.message };
    }

    return { order: order as OrderRow, items: (items || []) as OrderItemRow[], error: null };
  } catch (e: any) {
    if (local) return { order: local.order, items: local.items, error: null };
    return { order: null, items: [], error: e?.message || 'Could not reach the order service.' };
  }
}
