/* Danh sách đơn hàng của tôi + tải file sau khi đã thanh toán. */
(async () => {
  const root = document.getElementById('ordersRoot');
  const STATUS = { pending: 'Chờ thanh toán', paid: 'Đã thanh toán', cancelled: 'Đã hủy', refunded: 'Đã hoàn tiền' };

  if (!window.dsSupabase) return (root.innerHTML = '<div class="empty">Website chưa kết nối Supabase.</div>');
  const session = await DS.getSession();
  if (!session) return (root.innerHTML = '<div class="empty">Hãy <a class="text-link" href="login.html?next=orders.html">đăng nhập</a> để xem đơn hàng.</div>');

  const { data, error } = await window.dsSupabase.from('orders')
    .select('id,total_vnd,status,created_at,payment_code,order_items(product_id,product_name,unit_price_vnd)')
    .order('created_at', { ascending: false }).limit(50);
  if (error) return (root.innerHTML = '<div class="empty">Không tải được đơn hàng.</div>');
  if (!data.length) return (root.innerHTML = '<div class="empty">Bạn chưa có đơn hàng nào. <a class="text-link" href="store.html">Xem sản phẩm</a></div>');

  root.innerHTML = data.map((o) => `
    <section class="panel order">
      <div class="order-head">
        <div><b>Đơn ${DS.esc(o.payment_code || o.id.slice(0, 8))}</b><br><small class="muted">${new Date(o.created_at).toLocaleString('vi-VN')}</small></div>
        <div><span class="status ${DS.esc(o.status)}">${DS.esc(STATUS[o.status] || o.status)}</span> <b style="margin-left:10px">${DS.money(o.total_vnd)}</b></div>
      </div>
      ${(o.order_items || []).map((it) => `
        <div class="order-line">
          <span>${DS.esc(it.product_name)}</span>
          ${o.status === 'paid' ? `<button class="btn btn-small" data-dl data-order="${DS.esc(o.id)}" data-product="${DS.esc(it.product_id)}">Tải xuống</button>` : ''}
        </div>`).join('')}
      ${o.status === 'pending' ? `<div class="order-line"><span class="muted small">Chưa nhận được tiền.</span><a class="btn btn-small btn-accent" href="pay.html?order=${encodeURIComponent(o.id)}">Thanh toán</a></div>` : ''}
    </section>`).join('');

  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-dl]');
    if (!btn) return;
    btn.disabled = true;
    const res = await fetch(`/api/orders/download?order=${encodeURIComponent(btn.dataset.order)}&product=${encodeURIComponent(btn.dataset.product)}`, {
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    const out = await res.json().catch(() => ({}));
    btn.disabled = false;
    if (!res.ok) return DS.toast(out.error || 'Không tải được file.');
    location.href = out.url;
  });
})();
