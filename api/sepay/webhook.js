const { env, json, adminHeaders, safeEqual } = require('../_utils');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  try {
    const expected = `Apikey ${env('SEPAY_WEBHOOK_API_KEY')}`;
    if (!safeEqual(req.headers.authorization || '', expected)) {
      return json(res, 401, { success: false, error: 'Unauthorized' });
    }

    const body = req.body || {};
    const eventId = String(body.id || '');
    if (!eventId) return json(res, 400, { success: false, error: 'Missing event id' });

    // Accept events only for the configured receiving account.
    const expectedAccount = String(env('BANK_ACCOUNT')).replace(/\s+/g, '');
    const receivedAccount = String(body.accountNumber || '').replace(/\s+/g, '');
    if (!receivedAccount || receivedAccount !== expectedAccount) {
      return json(res, 200, { success: true, ignored: true });
    }

    const content = [body.content, body.description, body.code]
      .filter(Boolean).join(' ');
    const rpcResponse = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/process_sepay_payment`, {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({
        p_event_id: eventId,
        p_transfer_type: String(body.transferType || ''),
        p_transfer_amount: Number(body.transferAmount || 0),
        p_content: content,
        p_reference_code: String(body.referenceCode || ''),
        p_payload: body
      })
    });
    const result = await rpcResponse.json().catch(() => ({}));
    if (!rpcResponse.ok) {
      console.error('[sepay-webhook] RPC failed', rpcResponse.status, result);
      return json(res, 500, { success: false });
    }
    return json(res, 200, { success: true });
  } catch (error) {
    console.error('[sepay-webhook]', error.message);
    return json(res, 500, { success: false });
  }
};
