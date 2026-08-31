import type {
  EntitlementRow,
  FulfilmentStatus,
  OrderPaymentStatus,
  PaymentRecord,
  StoreOrder,
  StoreOrderItem,
} from '@/types';
import { isSupabaseConfigured, requireSupabase } from '@/lib/supabase';
import { db, uid } from '@/lib/store';

/* ------------------------------------------------------------------ */
/* Row mapping                                                         */
/* ------------------------------------------------------------------ */

function mapOrder(row: Record<string, unknown>): StoreOrder {
  return {
    id: String(row.id),
    reference: String(row.reference),
    userId: (row.user_id as string | null) ?? null,
    email: String(row.email),
    status: row.status as OrderPaymentStatus,
    fulfilment: row.fulfilment as FulfilmentStatus,
    total: Number(row.total),
    currency: (row.currency as StoreOrder['currency']) ?? 'TZS',
    items: (row.items as StoreOrderItem[]) ?? [],
    paymentMethod: String(row.payment_method ?? ''),
    provider: String(row.provider ?? ''),
    txRef: (row.tx_ref as string | null) ?? null,
    customerName: String(row.customer_name ?? ''),
    phone: String(row.phone ?? ''),
    country: String(row.country ?? 'Tanzania'),
    region: String(row.region ?? ''),
    address: String(row.address ?? ''),
    notes: (row.notes as string | null) ?? null,
    marketingConsent: Boolean(row.marketing_consent ?? false),
    couponCode: (row.coupon_code as string | null) ?? null,
    discount: Number(row.discount ?? 0),
    courierRef: (row.courier_ref as string | null) ?? null,
    isPreorder: Boolean(row.is_preorder ?? false),
    createdAt: String(row.created_at),
    paidAt: (row.paid_at as string | null) ?? null,
    updatedAt: String(row.updated_at),
  };
}

function mapPayment(row: Record<string, unknown>): PaymentRecord {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    userId: (row.user_id as string | null) ?? null,
    txRef: String(row.tx_ref),
    provider: String(row.provider ?? 'Flutterwave'),
    method: String(row.method ?? ''),
    amount: Number(row.amount),
    currency: (row.currency as PaymentRecord['currency']) ?? 'TZS',
    status: row.status as PaymentRecord['status'],
    createdAt: String(row.created_at),
    confirmedAt: (row.confirmed_at as string | null) ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Demo (localStorage) fallback for when Supabase is not configured.   */
/* ------------------------------------------------------------------ */

const KEY = 'sns.commerce.orders';

function demoRead(): StoreOrder[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoreOrder[]) : [];
  } catch {
    return [];
  }
}

function demoWrite(orders: StoreOrder[]): void {
  localStorage.setItem(KEY, JSON.stringify(orders));
}

function demoPaymentRead(): PaymentRecord[] {
  try {
    const raw = localStorage.getItem('sns.commerce.payments');
    return raw ? (JSON.parse(raw) as PaymentRecord[]) : [];
  } catch {
    return [];
  }
}

function demoPaymentWrite(payments: PaymentRecord[]): void {
  localStorage.setItem('sns.commerce.payments', JSON.stringify(payments));
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export interface CreateOrderInput {
  email: string;
  userId: string | null;
  items: StoreOrderItem[];
  total: number;
  currency: StoreOrder['currency'];
  paymentMethod: string;
  provider: string;
  customerName: string;
  phone: string;
  country: string;
  region: string;
  address: string;
  notes?: string;
  marketingConsent?: boolean;
  couponCode?: string | null;
  discount?: number;
  isPreorder: boolean;
}

function makeReference(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-6);
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SNS-${stamp}${rand}`;
}

export async function createOrder(input: CreateOrderInput): Promise<{ order: StoreOrder; payment: PaymentRecord }> {
  if (isSupabaseConfigured()) {
    const sb = requireSupabase();
    const reference = makeReference();

    const { data: orderRow, error: orderError } = await sb
      .from('orders')
      .insert({
        reference,
        user_id: input.userId,
        email: input.email.trim().toLowerCase(),
        status: 'pending',
        fulfilment: input.isPreorder ? 'preorder_confirmed' : 'awaiting_processing',
        total: input.total,
        currency: input.currency,
        items: input.items as unknown as Record<string, never>[],
        payment_method: input.paymentMethod,
        provider: input.provider,
        customer_name: input.customerName,
        phone: input.phone,
        country: input.country,
        region: input.region,
        address: input.address,
        notes: input.notes ?? null,
        marketing_consent: Boolean(input.marketingConsent),
        coupon_code: input.couponCode ?? null,
        discount: input.discount ?? 0,
        is_preorder: input.isPreorder,
      })
      .select('*')
      .single();
    if (orderError || !orderRow) {
      throw new Error(orderError?.message ?? 'Unable to create order.');
    }

    const txRef = reference;
    const { data: paymentRow, error: paymentError } = await sb
      .from('payments')
      .insert({
        order_id: orderRow.id,
        user_id: input.userId,
        tx_ref: txRef,
        provider: input.provider,
        method: input.paymentMethod,
        amount: input.total,
        currency: input.currency,
        status: 'pending',
      })
      .select('*')
      .single();
    if (paymentError || !paymentRow) {
      throw new Error(paymentError?.message ?? 'Unable to create payment record.');
    }

    return { order: mapOrder(orderRow as Record<string, unknown>), payment: mapPayment(paymentRow as Record<string, unknown>) };
  }

  const order: StoreOrder = {
    id: uid('ord'),
    reference: makeReference(),
    userId: input.userId,
    email: input.email.trim().toLowerCase(),
    status: 'pending',
    fulfilment: input.isPreorder ? 'preorder_confirmed' : 'awaiting_processing',
    total: input.total,
    currency: input.currency,
    items: input.items,
    paymentMethod: input.paymentMethod,
    provider: input.provider,
    txRef: null,
    customerName: input.customerName,
    phone: input.phone,
    country: input.country,
    region: input.region,
    address: input.address,
    notes: input.notes ?? null,
    marketingConsent: Boolean(input.marketingConsent),
    couponCode: input.couponCode ?? null,
    discount: input.discount ?? 0,
    courierRef: null,
    isPreorder: input.isPreorder,
    createdAt: new Date().toISOString(),
    paidAt: null,
    updatedAt: new Date().toISOString(),
  };
  const payment: PaymentRecord = {
    id: uid('pay'),
    orderId: order.id,
    userId: input.userId,
    txRef: order.reference,
    provider: input.provider,
    method: input.paymentMethod,
    amount: input.total,
    currency: input.currency,
    status: 'pending',
    createdAt: new Date().toISOString(),
    confirmedAt: null,
  };
  demoWrite([...demoRead(), order]);
  demoPaymentWrite([...demoPaymentRead(), payment]);
  return { order, payment };
}

/** Demo-only completion: mark paid and grant entitlement locally. */
export function completeDemoOrder(orderId: string): StoreOrder {
  const orders = demoRead();
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx < 0) throw new Error('Order not found.');
  const order = orders[idx];
  order.status = 'paid';
  order.paidAt = new Date().toISOString();
  order.updatedAt = new Date().toISOString();
  demoWrite(orders);

  const payments = demoPaymentRead().map((p) =>
    p.orderId === orderId ? { ...p, status: 'confirmed' as const, confirmedAt: new Date().toISOString() } : p,
  );
  demoPaymentWrite(payments);

  const entitlements = db
    .read<{ id: string; userId: string; bookId: string; orderId: string; grantedAt: string }>('entitlements')
    .filter((e) => !(e.userId === order.userId && order.items.some((i) => i.bookId === e.bookId)));
  for (const item of order.items.filter((i) => i.edition === 'ebook' || i.edition === 'bundle')) {
    entitlements.push({
      id: uid('ent'),
      userId: order.userId ?? 'guest',
      bookId: item.bookId,
      orderId: order.id,
      grantedAt: new Date().toISOString(),
    });
  }
  db.write('entitlements', entitlements);
  return order;
}

export async function listMyOrders(userId: string): Promise<StoreOrder[]> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => mapOrder(r as Record<string, unknown>));
  }
  return demoRead()
    .filter((o) => o.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface AdminOrderFilter {
  status?: OrderPaymentStatus | '';
  fulfilment?: FulfilmentStatus | '';
  q?: string;
  product?: string;
  dateFrom?: string;
  dateTo?: string;
}

export async function listAllOrders(filter?: AdminOrderFilter): Promise<StoreOrder[]> {
  if (isSupabaseConfigured()) {
    let query = requireSupabase().from('orders').select('*').order('created_at', { ascending: false });
    if (filter?.status) query = query.eq('status', filter.status);
    if (filter?.fulfilment) query = query.eq('fulfilment', filter.fulfilment);
    const { data, error } = await query;
    if (error) throw error;
    let rows = (data ?? []).map((r) => mapOrder(r as Record<string, unknown>));
    if (filter?.product) {
      rows = rows.filter((o) => o.items.some((i) => i.bookSlug === filter.product));
    }
    if (filter?.q) {
      const q = filter.q.toLowerCase();
      rows = rows.filter(
        (o) =>
          o.reference.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.email.toLowerCase().includes(q) ||
          o.phone.toLowerCase().includes(q),
      );
    }
    if (filter?.dateFrom) rows = rows.filter((o) => o.createdAt >= `${filter.dateFrom}T00:00:00`);
    if (filter?.dateTo) rows = rows.filter((o) => o.createdAt <= `${filter.dateTo}T23:59:59`);
    return rows;
  }
  let rows = demoRead();
  if (filter?.status) rows = rows.filter((o) => o.status === filter.status);
  if (filter?.fulfilment) rows = rows.filter((o) => o.fulfilment === filter.fulfilment);
  if (filter?.q) {
    const q = filter.q.toLowerCase();
    rows = rows.filter(
      (o) =>
        o.reference.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.email.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q),
    );
  }
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateOrderStatus(orderId: string, status: OrderPaymentStatus): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await requireSupabase().from('orders').update({ status }).eq('id', orderId);
    if (error) throw error;
    return;
  }
  const orders = demoRead();
  const order = orders.find((o) => o.id === orderId);
  if (order) {
    order.status = status;
    order.updatedAt = new Date().toISOString();
    demoWrite(orders);
  }
}

export async function updateOrderFulfilment(orderId: string, fulfilment: FulfilmentStatus): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await requireSupabase().from('orders').update({ fulfilment }).eq('id', orderId);
    if (error) throw error;
    return;
  }
  const orders = demoRead();
  const order = orders.find((o) => o.id === orderId);
  if (order) {
    order.fulfilment = fulfilment;
    order.updatedAt = new Date().toISOString();
    demoWrite(orders);
  }
}

export async function setCourierRef(orderId: string, courierRef: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await requireSupabase().from('orders').update({ courier_ref: courierRef }).eq('id', orderId);
    if (error) throw error;
    return;
  }
  const orders = demoRead();
  const order = orders.find((o) => o.id === orderId);
  if (order) {
    order.courierRef = courierRef;
    order.updatedAt = new Date().toISOString();
    demoWrite(orders);
  }
}

export async function getOrderByReference(reference: string, email: string): Promise<StoreOrder | null> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('orders')
      .select('*')
      .eq('reference', reference)
      .eq('email', email.trim().toLowerCase())
      .maybeSingle();
    if (error || !data) return null;
    return mapOrder(data as Record<string, unknown>);
  }
  const order = demoRead().find((o) => o.reference === reference && o.email.toLowerCase() === email.trim().toLowerCase());
  return order ?? null;
}

/** Guest-safe tracking lookup via the lookup_order RPC (no login required). */
export async function lookupOrderGuest(reference: string, email: string): Promise<StoreOrder | null> {
  if (!isSupabaseConfigured()) return getOrderByReference(reference, email);
  const { data, error } = await requireSupabase().rpc('lookup_order', {
    p_ref: reference,
    p_email: email.trim().toLowerCase(),
  });
  if (error || !data) return null;
  const row = data as Record<string, unknown>;
  return {
    id: '',
    reference: String(row.reference),
    userId: null,
    email: email.trim().toLowerCase(),
    status: row.status as OrderPaymentStatus,
    fulfilment: row.fulfilment as FulfilmentStatus,
    total: Number(row.total),
    currency: (row.currency as StoreOrder['currency']) ?? 'TZS',
    items: (row.items as StoreOrderItem[]) ?? [],
    paymentMethod: '',
    provider: '',
    txRef: null,
    customerName: '',
    phone: '',
    country: '',
    region: '',
    address: '',
    notes: null,
    marketingConsent: false,
    couponCode: null,
    discount: 0,
    courierRef: (row.courier_ref as string | null) ?? null,
    isPreorder: Boolean(row.is_preorder),
    createdAt: String(row.created_at),
    paidAt: null,
    updatedAt: String(row.updated_at),
  };
}

/* ------------------------------------------------------------------ */
/* Entitlements (e-book access)                                        */
/* ------------------------------------------------------------------ */

export async function myEntitlements(userId: string, includingRevoked = false): Promise<EntitlementRow[]> {
  if (isSupabaseConfigured()) {
    let q = requireSupabase().from('entitlements').select('*').eq('user_id', userId);
    if (!includingRevoked) q = q.eq('revoked', false);
    const { data, error } = await q.order('granted_at', { ascending: false });
    if (error) return [];
    return (data ?? []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      bookSlug: String(r.book_slug),
      orderId: (r.order_id as string | null) ?? null,
      grantedAt: String(r.granted_at),
      revoked: Boolean(r.revoked),
    }));
  }
  const all = db
    .read<{ userId: string; bookId: string; revoked?: boolean }>('entitlements')
    .filter((e) => e.userId === userId);
  return all
    .map((e, i) => ({
      id: `ent-demo-${i}`,
      userId,
      // Demo entitlements keyed by bookId; resolved in library via seed.
      bookSlug: e.bookId,
      orderId: null,
      grantedAt: new Date().toISOString(),
      revoked: Boolean(e.revoked),
    }));
}

export async function hasEntitlement(userId: string, bookSlug: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const { data, error } = await requireSupabase()
      .from('entitlements')
      .select('id')
      .eq('user_id', userId)
      .eq('book_slug', bookSlug)
      .eq('revoked', false)
      .maybeSingle();
    return Boolean(!error && data);
  }
  return db
    .read<{ userId: string; bookId: string }>('entitlements')
    .some((e) => e.userId === userId && e.bookId === bookSlug);
}

export async function grantEntitlement(input: { userId: string; bookSlug: string; orderId?: string }): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await requireSupabase()
      .from('entitlements')
      .upsert({
        user_id: input.userId,
        book_slug: input.bookSlug,
        order_id: input.orderId ?? null,
        revoked: false,
        revoked_at: null,
      })
      .select();
    if (error) throw error;
    return;
  }
  const all = db
    .read<{ userId: string; bookId: string; revoked?: boolean }>('entitlements')
    .filter((e) => !(e.userId === input.userId && e.bookId === input.bookSlug));
  all.push({ userId: input.userId, bookId: input.bookSlug });
  db.write('entitlements', all);
}

export async function revokeEntitlement(userId: string, bookSlug: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const { error } = await requireSupabase()
      .from('entitlements')
      .update({ revoked: true, revoked_at: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('book_slug', bookSlug);
    if (error) throw error;
    return;
  }
  const all = db
    .read<{ userId: string; bookId: string; revoked?: boolean }>('entitlements')
    .map((e) => (e.userId === userId && e.bookId === bookSlug ? { ...e, revoked: true } : e));
  db.write('entitlements', all);
}

/* ------------------------------------------------------------------ */
/* CSV export (admin)                                                  */
/* ------------------------------------------------------------------ */

function csvCell(value: unknown): string {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function ordersToCsv(orders: StoreOrder[]): string {
  const header = [
    'Reference', 'Date', 'Status', 'Fulfilment', 'Customer', 'Email', 'Phone',
    'Country', 'Region', 'Address', 'Items', 'Total', 'Currency', 'Payment',
    'Coupon', 'Discount', 'Courier Ref', 'Pre-order', 'Marketing consent',
  ];
  const lines = orders.map((o) =>
    [
      o.reference, o.createdAt, o.status, o.fulfilment, o.customerName, o.email, o.phone,
      o.country, o.region, o.address,
      o.items
        .map((i) => `${i.title} (${i.editionLabel}) x${i.quantity}`)
        .join('; '),
      o.total, o.currency, o.paymentMethod, o.couponCode ?? '', o.discount, o.courierRef ?? '',
      o.isPreorder ? 'yes' : 'no', o.marketingConsent ? 'yes' : 'no',
    ].map(csvCell).join(','),
  );
  return [header.join(','), ...lines].join('\n');
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}