const { env, json, getUser, adminHeaders } = require('../_utils');

// Cấp link tải có hạn 5 phút, chỉ khi đơn hàng của người dùng đã được thanh toán.
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  try {
    const user = await getUser(req);
    if (!user) return json(res, 401, { error: 'Vui lòng đăng nhập.' });

    const orderId = String(req.query.order || '');
    const productId = String(req.query.product || '');
    const uuid = /^[0-9a-f-]{36}$/i;
    if (!uuid.test(orderId) || !uuid.test(productId)) return json(res, 400, { error: 'Yêu cầu không hợp lệ.' });

    const base = env('SUPABASE_URL');
    const headers = adminHeaders();
    const get = async (path) => {
      const r = await fetch(`${base}/rest/v1/${path}`, { headers });
      const rows = await r.json().catch(() => []);
      return r.ok && Array.isArray(rows) ? rows : [];
    };

    const orders = await get(`orders?select=id,status&id=eq.${encodeURIComponent(orderId)}&user_id=eq.${encodeURIComponent(user.id)}&limit=1`);
    if (!orders[0]) return json(res, 404, { error: 'Không tìm thấy đơn hàng.' });
    if (orders[0].status !== 'paid') return json(res, 403, { error: 'Đơn hàng chưa được thanh toán.' });

    const items = await get(`order_items?select=id&order_id=eq.${encodeURIComponent(orderId)}&product_id=eq.${encodeURIComponent(productId)}&limit=1`);
    if (!items[0]) return json(res, 404, { error: 'Sản phẩm không thuộc đơn hàng này.' });

    const products = await get(`products?select=file_path&id=eq.${encodeURIComponent(productId)}&limit=1`);
    const filePath = products[0] && products[0].file_path;
    if (!filePath) return json(res, 404, { error: 'Sản phẩm này chưa có file. Vui lòng liên hệ người bán.' });

    const bucket = process.env.DOWNLOAD_BUCKET || 'products';
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const sign = await fetch(`${base}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${encodedPath}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ expiresIn: 300 })
    });
    const signed = await sign.json().catch(() => ({}));
    if (!sign.ok || !signed.signedURL) {
      console.error('[download] sign failed', sign.status, signed);
      return json(res, 500, { error: 'Không tạo được link tải. Hãy kiểm tra file đã upload đúng bucket chưa.' });
    }
    const fileName = filePath.split('/').pop();
    return json(res, 200, { url: `${base}/storage/v1${signed.signedURL}&download=${encodeURIComponent(fileName)}` });
  } catch (error) {
    console.error('[download]', error.message);
    return json(res, 500, { error: 'Không thể tải file lúc này.' });
  }
};
