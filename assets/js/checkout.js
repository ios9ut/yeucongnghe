/* Trang đặt hàng: tạo đơn trên server rồi chuyển sang trang thanh toán. */
(async () => {
  const $ = (id) => document.getElementById(id);
  const form = $('checkoutForm');
  const summary = $('checkoutSummary');
  const msg = (text, error = true) => {
    const el = $('checkoutMsg');
    el.className = 'msg ' + (error ? 'error' : 'ok');
    el.textContent = text;
  };

  const lines = await DS.cartLines();
  const total = lines.reduce((s, p) => s + p.price, 0);
  summary.innerHTML = lines.length
    ? `<h2>Đơn hàng của bạn</h2>
       ${lines.map((p) => `<div class="summary-line"><span>${DS.esc(p.name)}</span><span>${DS.money(p.price)}</span></div>`).join('')}
       <div class="summary-line summary-total"><span>Tổng thanh toán</span><span>${DS.money(total)}</span></div>`
    : '<h2>Đơn hàng của bạn</h2><p class="muted">Giỏ hàng đang trống. <a class="text-link" href="store.html">Xem sản phẩm</a></p>';

  if (!window.dsSupabase) {
    form.querySelector('button').disabled = true;
    msg('Website chưa kết nối Supabase nên chưa đặt hàng được. Xem file HUONG-DAN.md.');
    return;
  }
  const session = await DS.getSession();
  if (!session) {
    form.querySelector('button').disabled = true;
    $('checkoutMsg').className = 'msg';
    $('checkoutMsg').innerHTML = 'Bạn cần <a class="text-link" href="login.html?next=checkout.html">đăng nhập</a> để đặt hàng.';
    return;
  }
  if (!lines.length) form.querySelector('button').disabled = true;

  form.elements.email.value = session.user.email || '';
  const { data: profile } = await window.dsSupabase.from('profiles').select('full_name').eq('id', session.user.id).maybeSingle();
  if (profile && profile.full_name) form.elements.name.value = profile.full_name;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!lines.length) return;
    const button = form.querySelector('button');
    button.disabled = true;
    msg('Đang tạo đơn hàng…', false);
    const { data, error } = await window.dsSupabase.rpc('create_order', {
      p_items: lines.map((p) => ({ product_id: p.id, quantity: 1 })),
      p_customer_name: form.elements.name.value,
      p_customer_email: form.elements.email.value
    });
    if (error) {
      button.disabled = false;
      return msg(error.message || 'Không tạo được đơn hàng.');
    }
    DS.setCart([]);
    location.href = `pay.html?order=${encodeURIComponent(data)}`;
  });
})();
