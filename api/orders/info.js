const { env, json, getUser, adminHeaders, transferContent, qrUrl } = require('../_utils');

// Trả thông tin chuyển khoản (QR, số tài khoản, nội dung) cho MỘT đơn hàng của chính người đang đăng nhập.
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  try {
    if (process.env.PAYMENT_MODE !== 'sepay') {
      return json(res, 503, { error: 'Thanh toán chuyển khoản chưa được bật trên website này.' });
    }
    const user = await getUser(req);
    if (!user) return json(res, 401, { error: 'Vui lòng đăng nhập.' });

    const id = String(req.query.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json(res, 400, { error: 'Mã đơn hàng không hợp lệ.' });

    const url = `${env('SUPABASE_URL')}/rest/v1/orders?select=id,status,total_vnd,payment_code&id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`;
    const response = await fetch(url, { headers: adminHeaders() });
    const rows = await response.json().catch(() => []);
    if (!response.ok || !rows[0]) return json(res, 404, { error: 'Không tìm thấy đơn hàng.' });

    const order = rows[0];
    if (order.status !== 'pending') return json(res, 409, { error: 'Đơn hàng không ở trạng thái chờ thanh toán.', status: order.status });

    return json(res, 200, {
      id: order.id,
      status: order.status,
      totalVnd: order.total_vnd,
      paymentCode: order.payment_code,
      transferContent: transferContent(order.payment_code),
      qrUrl: qrUrl(order.total_vnd, order.payment_code),
      bankCode: env('BANK_CODE'),
      bankName: process.env.BANK_NAME || env('BANK_CODE'),
      accountName: process.env.BANK_ACCOUNT_NAME || '',
      accountNumber: env('BANK_ACCOUNT')
    });
  } catch (error) {
    console.error('[order-info]', error.message);
    return json(res, 500, { error: 'Máy chủ chưa được cấu hình đầy đủ.' });
  }
};
