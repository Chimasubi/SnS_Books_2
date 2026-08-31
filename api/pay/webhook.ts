import type { IncomingMessage, ServerResponse } from 'node:http';
import { getEnv, json, readJson, supabaseAdmin, flutterwaveVerifyReference } from '../_lib.js';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  try {
    const secretHash = getEnv('FLUTTERWAVE_VERIF_HASH');
    if (secretHash) {
      const providedHash = req.headers['verif-hash'] ?? '';
      if (providedHash !== secretHash) {
        return json(res, 401, { error: 'invalid_signature' });
      }
    }

    const body = (await readJson(req)) as Record<string, unknown>;
    const event = String(body.event ?? '');
    const data = (body.data ?? {}) as Record<string, unknown>;

    if (event === 'charge.completed' && data.status === 'successful' && data.tx_ref) {
      const txRef = String(data.tx_ref);

      const sb = await supabaseAdmin();
      const { data: pay } = await sb
        .from('payments')
        .select('id, status')
        .eq('tx_ref', txRef)
        .maybeSingle();

      // Already processed — idempotent.
      if (!pay || pay.status === 'confirmed') return json(res, 200, { ok: true });

      // Double-verify the transaction server-side.
      const fw = await flutterwaveVerifyReference(txRef);
      if (!fw?.ok) return json(res, 200, { ok: false, reason: 'fw_verify_failed' });

      const { error } = await sb.rpc('complete_purchase', { p_tx_ref: txRef });
      if (error) {
        console.error('Webhook complete_purchase error:', error);
        return json(res, 500, { error: error.message });
      }

      return json(res, 200, { ok: true });
    }

    // For other events we just acknowledge.
    return json(res, 200, { ok: true });
  } catch (err) {
    console.error('Webhook error:', err);
    return json(res, 200, { ok: true }); // return 200 to avoid retries on client code issues
  }
}