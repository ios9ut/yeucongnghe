/* Trang quản trị: chỉ tài khoản có role = 'admin' mới xem được. Quyền thật nằm ở RLS của Supabase. */
(async () => {
  const root = document.getElementById('adminRoot');
  const $ = (id) => document.getElementById(id);
  const STATUS = { pending: 'Chờ thanh toán', paid: 'Đã thanh toán', cancelled: 'Đã hủy', refunded: 'Đã hoàn tiền' };

  if (!window.dsSupabase) return (root.innerHTML = '<div class="empty">Website chưa kết nối Supabase.</div>');
  const session = await DS.getSession();
  if (!session) return (root.innerHTML = '<div class="empty">Hãy <a class="text-link" href="../login.html?next=admin/index.html">đăng nhập</a>.</div>');
  const db = window.dsSupabase;
  const { data: me } = await db.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
  if (!me || me.role !== 'admin') return (root.innerHTML = '<div class="empty">Tài khoản này không có quyền quản trị.</div>');

  function slugify(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6);
  }

  async function render() {
    const [products, orders] = await Promise.all([
      db.from('products').select('id,name,price_vnd,is_active,category').order('created_at', { ascending: false }),
      db.from('orders').select('id,customer_name,customer_email,total_vnd,status,payment_code,payment_provider,created_at').order('created_at', { ascending: false }).limit(100)
    ]);
    const ps = products.data || [], os = orders.data || [];
    const paid = os.filter((o) => o.status === 'paid');
    $('statProducts').textContent = ps.length;
    $('statPaid').textContent = paid.length;
    $('statRevenue').textContent = DS.money(paid.reduce((s, o) => s + o.total_vnd, 0));

    $('adminProducts').innerHTML = ps.map((p) => `
      <div class="order-line"><span>${DS.esc(p.name)}<br><small class="muted">${DS.money(p.price_vnd)} · ${p.is_active ? 'đang bán' : 'đang ẩn'}</small></span>
      <button class="btn btn-small btn-outline" data-toggle="${p.id}" data-active="${p.is_active}">${p.is_active ? 'Ẩn' : 'Hiện'}</button></div>`).join('') || '<p class="muted">Chưa có sản phẩm.</p>';

    $('adminOrders').innerHTML = os.length ? `<table class="table"><thead><tr><th>Mã</th><th>Khách</th><th>Tiền</th><th>Trạng thái</th><th>Ngày</th></tr></thead><tbody>${os.map((o) => `
      <tr><td>${DS.esc(o.payment_code || '')}</td><td>${DS.esc(o.customer_name)}<br><small class="muted">${DS.esc(o.customer_email)}</small></td>
      <td>${DS.money(o.total_vnd)}</td><td>${DS.esc(STATUS[o.status] || o.status)}${o.payment_provider ? `<br><small class="muted">${DS.esc(o.payment_provider)}</small>` : ''}</td>
      <td>${new Date(o.created_at).toLocaleDateString('vi-VN')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Chưa có đơn hàng.</p>';
  }

  root.querySelector('[data-ready]').classList.remove('hidden');
  root.querySelector('[data-loading]').remove();
  await render();

  $('adminProductForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const f = new FormData(event.target);
    const { error } = await db.from('products').insert({
      name: f.get('name').trim(), slug: slugify(f.get('name')), category: f.get('category'),
      price_vnd: Number(f.get('price')), description: f.get('description').trim(),
      file_path: (f.get('file_path') || '').trim() || null
    });
    if (error) return DS.toast('Lỗi: ' + error.message);
    DS.toast('Đã thêm sản phẩm.');
    event.target.reset();
    render();
  });

  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-toggle]');
    if (!btn) return;
    const { error } = await db.from('products').update({ is_active: btn.dataset.active !== 'true' }).eq('id', btn.dataset.toggle);
    if (error) return DS.toast('Lỗi: ' + error.message);
    render();
  });
})();
