import type { IncomingMessage, ServerResponse } from 'node:http';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function getEnv(key: string): string {
  return process.env[key] ?? '';
}

export function json(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export async function supabaseAdmin(): Promise<SupabaseClient> {
  const url = getEnv('SUPABASE_URL');
  const key = getEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  return createClient(url, key);
}

export async function flutterwaveCreatePayment(params: {
  txRef: string;
  amount: number;
  currency: string;
  paymentOption: string;
  customer: { email: string; name: string; phonenumber: string };
  description: string;
  redirectUrl: string;
}): Promise<{ link: string }> {
  const secret = getEnv('FLUTTERWAVE_SECRET_KEY');
  if (!secret) throw new Error('Missing FLUTTERWAVE_SECRET_KEY.');
  const res = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tx_ref: params.txRef,
      amount: params.amount,
      currency: params.currency,
      redirect_url: params.redirectUrl,
      payment_options: params.paymentOption,
      customer: params.customer,
      customizations: { title: 'SNS Books', description: params.description },
    }),
  });
  const data = (await res.json()) as {
    status?: string;
    message?: string;
    data?: { link?: string };
  };
  const link = data.data?.link;
  if (!link) throw new Error(data.message ?? 'Flutterwave did not return a payment link.');
  return { link };
}

export async function flutterwaveVerifyReference(txRef: string): Promise<{
  ok: boolean;
  status?: string;
  amount?: number;
  currency?: string;
} | null> {
  const secret = getEnv('FLUTTERWAVE_SECRET_KEY');
  if (!secret) return null;
  const res = await fetch(
    `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`,
    { headers: { Authorization: `Bearer ${secret}` } },
  );
  if (!res.ok) return null;
  const body = (await res.json()) as {
    status?: string;
    data?: { status?: string; amount?: number; currency?: string; tx_ref?: string };
  };
  const tx = body.data;
  if (!tx) return null;
  return {
    ok: body.status === 'success' && tx.status === 'successful',
    status: tx.status,
    amount: typeof tx.amount === 'number' ? tx.amount : tx.amount === null ? 0 : undefined,
    currency: tx.currency,
  };
}

export interface Item {
  bookSlug?: string;
  edition?: string;
  quantity?: number;
  stockItem?: boolean;
}

export async function stockAvailable(sb: SupabaseClient, items: Item[]): Promise<boolean> {
  for (const item of items) {
    if (!item.stockItem) continue;
    if (item.edition !== 'physical' && item.edition !== 'bundle') continue;
    if (!item.bookSlug) return false;
    const { data } = await sb.from('book_products').select('editions').eq('book_slug', item.bookSlug).single();
    if (!data) return false;
    const editions = (data.editions as Array<{ type: string; stock: number | null }>) ?? [];
    const edition = editions.find((e) => e.type === item.edition);
    if (!edition) return false;
    if (edition.stock === null) continue;
    if (edition.stock < (item.quantity ?? 1)) return false;
  }
  return true;
}

export async function readOrder(sb: SupabaseClient, orderId: string): Promise<{ items: Item[]; status: string } | null> {
  const { data } = await sb.from('orders').select('items, status').eq('id', orderId).single();
  return (data as { items: Item[]; status: string } | null) ?? null;
}