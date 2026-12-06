const crypto = require('crypto');

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.end(JSON.stringify(body));
}

async function getUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  const response = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, {
    headers: {
      apikey: env('SUPABASE_ANON_KEY'),
      Authorization: `Bearer ${token}`
    }
  });
  if (!response.ok) return null;
  return response.json();
}

function adminHeaders() {
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json'
  };
}

function safeEqual(a, b) {
  const aa = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

// Nội dung chuyển khoản hiển thị cho khách. Một số ngân hàng (vd. VietinBank cá nhân)
// yêu cầu tiền tố riêng như SEVQR: đặt vào biến QR_MEMO_PREFIX.
function transferContent(code) {
  const prefix = (process.env.QR_MEMO_PREFIX || '').trim();
  return prefix ? `${prefix} ${code}` : code;
}

function qrUrl(amount, code) {
  const params = new URLSearchParams({
    acc: env('BANK_ACCOUNT'),
    bank: env('BANK_CODE'),
    amount: String(amount),
    des: transferContent(code)
  });
  return `https://qr.sepay.vn/img?${params.toString()}`;
}

module.exports = { env, json, getUser, adminHeaders, safeEqual, transferContent, qrUrl };
