import type { IncomingMessage, ServerResponse } from 'node:http';
import { getEnv, json, readJson, supabaseAdmin, flutterwaveCreatePayment, stockAvailable, readOrder } from '../_lib.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  try {
    const body = await readJson(req);
    const orderId = String(body.orderId ?? '');
    const txRef = String(body.txRef ?? '');
    const amount = Number(body.amount ?? 0);
    const currency = String(body.currency ?? 'TZS');
    const method = String(body.method ?? '');
    const customer = (body.customer ?? {}) as { name?: string; email?: string; phone?: string; country?: string };
    const description = String(body.description ?? 'SNS Books purchase');
    const redirectBase = String(body.redirectBase ?? '');

    if (!orderId || !txRef || !amount) {
      return json(res, 400, { error: 'missing_required_fields' });
    }

    const sb = await supabaseAdmin();

    // Verify payment record
    const { data: pay } = await sb
      .from('payments')
      .select('id, order_id, amount, currency, status')
      .eq('tx_ref', txRef)
      .maybeSingle();
    if (!pay || pay.order_id !== orderId) return json(res, 400, { error: 'payment_not_found' });
    if (pay.status !== 'pending') return json(res, 400, { error: 'payment_not_pending' });
    if (Number(pay.amount) !== Number(amount) || pay.currency !== currency) {
      return json(res, 400, { error: 'amount_mismatch' });
    }

    // Verify order exists + pending
    const order = await readOrder(sb, orderId);
    if (!order || order.status !== 'pending') return json(res, 400, { error: 'order_not_pending' });

    // Stock sanity-check
    if (!(await stockAvailable(sb, order.items as any[]))) {
      return json(res, 400, { error: 'insufficient_stock' });
    }

    // If Flutterwave secret is not configured, just acknowledge for demo flow.
    const fwKey = getEnv('FLUTTERWAVE_SECRET_KEY');
    if (!fwKey) return json(res, 200, { demo: true, txRef });

    const base = (redirectBase || getEnv('VERCEL_URL') ? `https://${getEnv('VERCEL_URL')}` : 'http://localhost:5174').replace(/\/$/, '');

    const paymentOption =
      ['m-pesa', 'tigo-pesa', 'airtel-money'].includes(method)
        ? 'mobilemoney'
        : method === 'card'
        ? 'card'
        : 'mobilemoney';

    const fwData = await flutterwaveCreatePayment({
      txRef,
      amount: Number(amount),
      currency,
      paymentOption,
      customer: {
        name: customer.name ?? '',
        email: customer.email ?? '',
        phonenumber: customer.phone ?? '',
      },
      description,
      redirectUrl: `${base}/payment/success?tx_ref=${encodeURIComponent(txRef)}`,
    });

    return json(res, 200, { link: fwData.link, txRef });
  } catch (err) {
    return json(res, 500, { error: String(err) });
  }
}