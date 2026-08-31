import type { CurrencyCode, PaymentMethodInfo, PaymentOption } from '@/types';
import { isSupabaseConfigured } from '@/lib/supabase';

/**
 * Payment layer.
 *
 * Configured mode: Flutterwave (Tanzania Mobile Money + cards for diaspora).
 * The checkout creates an order/payment record, then redirects to a
 * Flutterwave payment link. The api/pay/verify endpoint confirms the
 * transaction and runs the server-side complete_purchase transaction.
 *
 * Unconfigured mode: the legacy SNS demo gateway so the static demo keeps
 * working until Supabase + Flutterwave keys are provided.
 */

const FLUTTERWAVE_METHODS: PaymentMethodInfo[] = [
  { id: 'm-pesa', label: 'M-Pesa', detail: 'Tanzania mobile money' },
  { id: 'tigo-pesa', label: 'Tigo Pesa', detail: 'Tanzania mobile money' },
  { id: 'airtel-money', label: 'Airtel Money', detail: 'Mobile money' },
  { id: 'card', label: 'Card', detail: 'Visa · Mastercard · international' },
];

const DEMO_METHODS: PaymentMethodInfo[] = [
  { id: 'm-pesa', label: 'M-Pesa', detail: 'Tanzania mobile money' },
  { id: 'tigo-pesa', label: 'Tigo Pesa', detail: 'Tanzania mobile money' },
  { id: 'card', label: 'Card', detail: 'Visa · Mastercard' },
  { id: 'paypal', label: 'PayPal', detail: 'International' },
];

const CURRENCIES: CurrencyCode[] = ['TZS', 'USD', 'EUR', 'GBP'];

export function paymentOptionsFor(_currency: CurrencyCode): PaymentOption[] {
  const methods = isSupabaseConfigured() ? FLUTTERWAVE_METHODS : DEMO_METHODS;
  return [
    {
      providerId: isSupabaseConfigured() ? 'flutterwave' : 'sns-demo-gateway',
      providerName: isSupabaseConfigured() ? 'Flutterwave' : 'SNS Demo Gateway',
      methods,
      currencies: CURRENCIES,
    },
  ];
}

export interface PaymentCustomer {
  name: string;
  email: string;
  phone: string;
  country: string;
}

export interface InitiateInput {
  orderId: string;
  txRef: string;
  amount: number;
  currency: CurrencyCode;
  method: string;
  customer: PaymentCustomer;
  description: string;
  redirectBase: string;
}

export interface InitiateResult {
  kind: 'link' | 'demo';
  link?: string;
  txRef: string;
}

export async function initiatePayment(input: InitiateInput): Promise<InitiateResult> {
  if (isSupabaseConfigured()) {
    try {
      const res = await fetch('/api/pay/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as { link?: string; demo?: boolean; error?: string };
      if (data.error) throw new Error(data.error);
      if (data.demo) return { kind: 'demo', txRef: input.txRef };
      if (data.link) return { kind: 'link', link: data.link, txRef: input.txRef };
    } catch (err) {
      console.warn('Flutterwave init failed, falling back to demo:', err);
    }
  }
  return { kind: 'demo', txRef: input.txRef };
}

export interface VerifyResult {
  status: 'paid' | 'pending' | 'failed' | 'not_found' | 'demo';
  orderId?: string;
  reference?: string;
}

export async function verifyPayment(txRef: string): Promise<VerifyResult> {
  if (isSupabaseConfigured()) {
    try {
      const res = await fetch(`/api/pay/verify?tx_ref=${encodeURIComponent(txRef)}`);
      const data = (await res.json()) as VerifyResult;
      return data;
    } catch {
      return { status: 'failed' };
    }
  }
  return { status: 'demo' };
}

export { getCoupon } from '@/lib/store';

// Kept for compatibility with older callers.
export function getProvider(id: string) {
  return { id, name: id === 'flutterwave' ? 'Flutterwave' : 'SNS Demo Gateway' };
}

export { FLUTTERWAVE_METHODS, DEMO_METHODS };