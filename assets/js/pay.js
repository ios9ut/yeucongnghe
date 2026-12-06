/* Trang thanh toán đơn hàng: QR chuyển khoản + tự động nhận biết khi tiền vào. */
(async () => {
  const $ = (id) => document.getElementById(id);
  const root = $('payRoot');
  const orderId = new URLSearchParams(location.search).get('order');
  let pollHandle = null;

  function show(html) { root.innerHTML = html; }
  function notice(text) { return `<div class="notice">${DS.esc(text)}</div>`; }

  if (!window.dsSupabase) return show('<div class="empty">Website chưa kết nối Supabase.</div>');
  const session = await DS.getSession();
  if (!session) return show(`<div class="empty">Hãy <a class="text-link" href="login.html?next=${encodeURIComponent('pay.html?order=' + (orderId || ''))}">đăng nhập</a> để xem đơn hàng.</div>`);
  if (!/^[0-9a-f-]{36}$/i.test(orderId || '')) return show('<div class="empty">Mã đơn hàng không hợp lệ.</div>');

  async function getOrder() {
    const { data } = await window.dsSupabase.from('orders')
      .select('id,status,total_vnd,payment_code,created_at').eq('id', orderId).maybeSingle();
    return data;
  }

  function showPaid(order) {
    if (pollHandle) clearInterval(pollHandle);
    show(`<div class="panel">
      <span class="payment-state paid">ĐÃ THANH TOÁN</span>
      <h2>Cảm ơn bạn, đơn hàng đã được xác nhận</h2>
      <p class="muted">Số tiền ${DS.money(order.total_vnd)}. Sản phẩm đã được thêm vào lịch sử mua hàng của bạn.</p>
      <a class="btn btn-accent" href="orders.html">Xem lịch sử mua hàng và tải file</a>
    </div>`);
  }

  async function showPending(order) {
    show(`<div class="pay-grid">
      <section class="panel" style="text-align:center">
        <span class="payment-state" id="payState">ĐANG CHỜ THANH TOÁN</span>
        <img id="payQr" class="payment-qr" alt="Mã QR chuyển khoản" hidden>
        <p class="small muted" id="qrHint">Đang tạo mã QR…</p>
      </section>
      <section class="panel">
        <h2>Thông tin chuyển khoản</h2>
        <div class="payment-details" id="payDetails"></div>
        <div id="payNotice"></div>
        <p class="small muted">Giữ nguyên nội dung chuyển khoản. Khi tiền vào tài khoản, trang này tự cập nhật trong vài giây, bạn không cần bấm gì thêm.</p>
      </section>
    </div>`);

    // Thông tin ngân hàng + QR từ server
    const res = await fetch(`/api/orders/info?id=${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    const info = await res.json().catch(() => ({}));
    if (res.ok && info.qrUrl) {
      $('payQr').src = info.qrUrl;
      $('payQr').hidden = false;
      $('qrHint').textContent = 'Quét bằng app ngân hàng để điền sẵn số tiền và nội dung.';
      $('payDetails').innerHTML = `
        <div><span>Ngân hàng</span><b>${DS.esc(info.bankName || info.bankCode)}</b></div>
        <div><span>Chủ tài khoản</span><b>${DS.esc(info.accountName || '')}</b></div>
        <div><span>Số tài khoản</span><b>${DS.esc(info.accountNumber)}</b></div>
        <div><span>Số tiền</span><b>${DS.money(info.totalVnd)}</b></div>
        <div><span>Nội dung</span><b><span class="payment-code">${DS.esc(info.transferContent)}</span></b></div>`;
    } else {
      $('qrHint').textContent = '';
      $('payNotice').innerHTML = notice(info.error || 'Thanh toán chuyển khoản chưa được bật trên website này.');
    }

    pollHandle = setInterval(async () => {
      const fresh = await getOrder();
      if (fresh && fresh.status === 'paid') showPaid(fresh);
    }, 4000);
  }

  const order = await getOrder();
  if (!order) return show('<div class="empty">Không tìm thấy đơn hàng.</div>');
  if (order.status === 'paid') return showPaid(order);
  if (order.status !== 'pending') return show(`<div class="empty">Đơn hàng này đã ở trạng thái “${DS.esc(order.status)}”.</div>`);
  showPending(order);
})();
