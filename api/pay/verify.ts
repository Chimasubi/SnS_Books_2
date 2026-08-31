import type { IncomingMessage, ServerResponse } from 'node:http';
import { getEnv, json, supabaseAdmin, flutterwaveVerifyReference } from '../_lib.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') return json(res, 405, { error: 'method_not_allowed' });

  try {
    const url = new URL(req.url ?? '/');
    const txRef = url.searchParams.get('tx_ref');
    if (!txRef) return json(res, 400, { error: 'tx_ref_missing' });

    const sb = await supabaseAdmin();
    const { data: pay } = await sb
      .from('payments')
      .select('id, order_id, amount, currency, status')
      .eq('tx_ref', txRef)
      .maybeSingle();
    if (!pay) return json(res, 200, { status: 'not_found' });

    // Already applied
    if (pay.status === 'confirmed') {
      const { data: order } = await sb.from('orders').select('id, reference').eq('id', pay.order_id).maybeSingle();
      return json(res, 200, { status: 'paid', orderId: order?.id ?? pay.order_id, reference: order?.reference ?? '' });
    }

    // Already failed
    if (pay.status === 'failed') return json(res, 200, { status: 'failed' });

    // Call Flutterwave verify
    const fwResult = await flutterwaveVerifyReference(txRef);
    if (!fwResult) {
      // FW not configured or unreachable → demo path (local completion may have already happened).
      const { data: order } = await sb.from('orders').select('id, status, reference').eq('id', pay.order_id).maybeSingle();
      if (order?.status === 'paid') return json(res, 200, { status: 'paid', orderId: order.id, reference: order.reference });
      return json(res, 200, { status: 'pending' });
    }

    if (fwResult.ok && typeof fwResult.amount === 'number' && fwResult.amount === Number(pay.amount) && fwResult.currency === pay.currency) {
      // Confirm via the atomic complete_purchase function.
      const { error } = await sb.rpc('complete_purchase', { p_tx_ref: txRef });
      if (error) {
        console.error('complete_purchase error:', error);
        return json(res, 500, { status: 'error', error: error.message });
      }
      const { data: order } = await sb.from('orders').select('id, reference').eq('id', pay.order_id).maybeSingle();
      return json(res, 200, { status: 'paid', orderId: order?.id ?? pay.order_id, reference: order?.reference ?? '' });
    }

    // Payment was rejected by Flutterwave
    if (fwResult.status === 'failed' || fwResult.status === 'cancelled') {
      await sb.from('payments').update({ status: 'failed' }).eq('id', pay.id);
      await sb.from('orders').update({ status: 'failed', fulfilment: 'cancelled' }).eq('id', pay.order_id);
      return json(res, 200, { status: 'failed' });
    }

    // Still pending / processing
    return json(res, 200, { status: 'pending' });
  } catch (err) {
    return json(res, 500, { status: 'error', error: String(err) });
  }
}