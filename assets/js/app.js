/* DigitalStore — dữ liệu sản phẩm, giỏ hàng, giao diện chung */
(function () {
  'use strict';

  const CART_KEY = 'digitalstore_cart_v2';
  const CATEGORIES = {
    code: 'Code & template',
    ai: 'Công cụ AI & sáng tạo',
    design: 'Thiết kế',
    learn: 'Tài liệu học'
  };

  // Sản phẩm mẫu: chỉ dùng khi chưa kết nối Supabase (chế độ xem thử).
  const seedProducts = [
    { id: 'p1', name: 'Nova Portfolio Template', category: 'code', price: 129000, oldPrice: 179000, badge: 'Bán chạy', description: 'Giao diện portfolio responsive cho developer và freelancer, gồm HTML, CSS, JavaScript dễ chỉnh sửa.' },
    { id: 'p2', name: 'Bộ prompt cho người làm nội dung', category: 'ai', price: 79000, oldPrice: 99000, badge: '', description: 'Bộ prompt có cấu trúc để lên ý tưởng, viết bài và lên kế hoạch nội dung.' },
    { id: 'p3', name: 'Minimal Icon Collection', category: 'design', price: 59000, oldPrice: 0, badge: 'Mới', description: 'Bộ icon tối giản đồng bộ nét, dùng cho website và ứng dụng.' },
    { id: 'p4', name: 'JavaScript cho người mới', category: 'learn', price: 0, oldPrice: 0, badge: 'Miễn phí', description: 'Tài liệu nhập môn JavaScript, có ví dụ thực hành.' },
    { id: 'p5', name: 'Pixel Game UI Pack', category: 'design', price: 99000, oldPrice: 129000, badge: '', description: 'Bộ thành phần giao diện phong cách pixel cho game 2D và prototype.' },
    { id: 'p6', name: 'Landing Page Source Code', category: 'code', price: 159000, oldPrice: 0, badge: '', description: 'Mẫu landing page nhẹ, dễ triển khai, có sẵn các phần giới thiệu sản phẩm cơ bản.' },
    { id: 'p7', name: 'Quy trình làm video ngắn', category: 'ai', price: 119000, oldPrice: 149000, badge: '', description: 'Quy trình từ ý tưởng, kịch bản đến danh sách cảnh quay cho video ngắn.' },
    { id: 'p8', name: 'Sổ tay công việc dạng số', category: 'learn', price: 49000, oldPrice: 0, badge: '', description: 'Mẫu sổ tay để ghi ý tưởng, theo dõi dự án và việc cần làm.' }
  ];

  const money = (n) => Number(n || 0).toLocaleString('vi-VN') + 'đ';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.append(t);
    setTimeout(() => t.remove(), 2600);
  }

  /* ---------- Phiên đăng nhập ---------- */
  async function getSession() {
    if (!window.dsSupabase) return null;
    const { data } = await window.dsSupabase.auth.getSession();
    return data.session || null;
  }

  /* ---------- Sản phẩm ---------- */
  let productsPromise = null;
  function loadProducts() {
    if (!productsPromise) {
      productsPromise = (async () => {
        if (!window.dsSupabase) return { items: seedProducts, demo: true };
        const { data, error } = await window.dsSupabase
          .from('products')
          .select('id,name,description,category,price_vnd,old_price_vnd,badge')
          .eq('is_active', true)
          .order('created_at', { ascending: true });
        if (error) {
          console.error('[products]', error.message);
          return { items: [], demo: false, error: true };
        }
        return {
          demo: false,
          items: data.map((r) => ({
            id: r.id, name: r.name, category: r.category, description: r.description || '',
            price: r.price_vnd, oldPrice: r.old_price_vnd || 0, badge: r.badge || ''
          }))
        };
      })();
    }
    return productsPromise;
  }

  /* ---------- Giỏ hàng (mỗi sản phẩm số chỉ mua 1 lần) ---------- */
  function getCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
  }
  function setCart(ids) {
    localStorage.setItem(CART_KEY, JSON.stringify(ids));
    updateCartCount();
  }
  function updateCartCount() {
    const n = getCart().length;
    document.querySelectorAll('.cart-count').forEach((el) => { el.textContent = n; });
  }
  async function cartLines() {
    const { items } = await loadProducts();
    const ids = getCart();
    return ids.map((id) => items.find((p) => p.id === id)).filter(Boolean);
  }

  /* ---------- Hiển thị ---------- */
  function priceHtml(p) {
    if (p.price === 0) return '<span class="price">Miễn phí</span>';
    const old = p.oldPrice > p.price ? `<s>${money(p.oldPrice)}</s>` : '';
    return `<span class="price">${money(p.price)}${old}</span>`;
  }

  function productCard(p) {
    const href = `product.html?id=${encodeURIComponent(p.id)}`;
    return `<article class="card">
      <a class="card-thumb cat-${esc(p.category)}" href="${href}">${esc(CATEGORIES[p.category] || 'Sản phẩm số')}</a>
      <div class="card-body">
        ${p.badge ? `<span class="tag">${esc(p.badge)}</span>` : ''}
        <h3><a href="${href}">${esc(p.name)}</a></h3>
        <p>${esc(p.description)}</p>
        <div class="card-foot">${priceHtml(p)}<span class="card-actions"><button class="btn btn-small btn-outline" data-add="${esc(p.id)}">Thêm</button><button class="btn btn-small btn-accent" data-buy="${esc(p.id)}">Mua ngay</button></span></div>
      </div>
    </article>`;
  }

  function loadError(el) {
    el.innerHTML = '<div class="empty" style="grid-column:1/-1">Không tải được danh sách sản phẩm. Hãy kiểm tra cấu hình Supabase và đã chạy file SQL chưa.</div>';
  }

  async function renderFeatured() {
    const el = document.getElementById('featuredProducts');
    if (!el) return;
    const r = await loadProducts();
    if (r.error) return loadError(el);
    el.innerHTML = r.items.length ? r.items.slice(0, 4).map(productCard).join('') : '<div class="empty" style="grid-column:1/-1">Chưa có sản phẩm nào.</div>';
  }

  async function renderStore() {
    const el = document.getElementById('storeProducts');
    if (!el) return;
    const r = await loadProducts();
    if (r.error) return loadError(el);
    const q = (document.getElementById('searchInput')?.value || '').trim().toLowerCase();
    const cat = document.querySelector('input[name="category"]:checked')?.value || 'all';
    const price = document.querySelector('input[name="price"]:checked')?.value || 'all';
    const sort = document.getElementById('sortSelect')?.value || 'featured';

    let list = r.items.filter((p) =>
      (cat === 'all' || p.category === cat) &&
      `${p.name} ${p.description}`.toLowerCase().includes(q) &&
      (price === 'all' ||
        (price === 'free' && p.price === 0) ||
        (price === 'under100' && p.price > 0 && p.price < 100000) ||
        (price === 'over100' && p.price >= 100000)));
    if (sort === 'price-low') list.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') list.sort((a, b) => b.price - a.price);
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'vi'));

    el.innerHTML = list.map(productCard).join('');
    document.getElementById('resultCount').textContent = `${list.length} sản phẩm`;
    document.getElementById('emptyState').classList.toggle('hidden', list.length > 0);
  }

  async function renderProduct() {
    const el = document.getElementById('productDetail');
    if (!el) return;
    const r = await loadProducts();
    const id = new URLSearchParams(location.search).get('id');
    const p = r.items.find((x) => x.id === id);
    if (!p) {
      el.innerHTML = '<div class="empty">Không tìm thấy sản phẩm. <a class="text-link" href="store.html">Quay lại cửa hàng</a></div>';
      return;
    }
    document.title = `${p.name} — DigitalStore`;
    el.innerHTML = `
      <div class="card-thumb cat-${esc(p.category)}">${esc(CATEGORIES[p.category] || '')}</div>
      <div>
        ${p.badge ? `<span class="tag">${esc(p.badge)}</span>` : ''}
        <h1>${esc(p.name)}</h1>
        <p>${esc(p.description)}</p>
        <div class="detail-price">${p.price === 0 ? 'Miễn phí' : money(p.price)}${p.oldPrice > p.price ? ` <s class="muted small">${money(p.oldPrice)}</s>` : ''}</div>
        <div class="detail-actions">
          <button class="btn btn-accent" data-buy="${esc(p.id)}">${p.price === 0 ? 'Nhận miễn phí' : 'Mua ngay bằng QR'}</button>
          <button class="btn btn-outline" data-add="${esc(p.id)}">Thêm vào giỏ</button>
        </div>
        <ul class="detail-meta">
          <li>Sản phẩm số, không giao hàng vật lý.</li>
          <li>Quét mã QR ngân hàng để thanh toán. Khi tiền vào, sản phẩm tự động xuất hiện trong “Đơn hàng” để tải về.</li>
        </ul>
      </div>`;
  }

  async function renderCart() {
    const el = document.getElementById('cartContent');
    if (!el) return;
    const lines = await cartLines();
    if (!lines.length) {
      el.innerHTML = '<div class="empty" style="grid-column:1/-1">Giỏ hàng đang trống.<br><br><a class="btn" href="store.html">Xem sản phẩm</a></div>';
      return;
    }
    const total = lines.reduce((s, p) => s + p.price, 0);
    el.innerHTML = `
      <div class="panel">${lines.map((p) => `
        <div class="cart-item">
          <div class="cart-item-info"><b>${esc(p.name)}</b><small>${esc(CATEGORIES[p.category] || '')}</small></div>
          <strong>${p.price === 0 ? 'Miễn phí' : money(p.price)}</strong>
          <button class="remove-btn" data-remove="${esc(p.id)}">Xóa</button>
        </div>`).join('')}</div>
      <aside class="panel">
        <h2>Tóm tắt</h2>
        <div class="summary-line"><span>${lines.length} sản phẩm</span><span>${money(total)}</span></div>
        <div class="summary-line summary-total"><span>Tổng cộng</span><span>${money(total)}</span></div>
        <a class="btn btn-accent btn-block" href="checkout.html">Thanh toán</a>
      </aside>`;
  }

  /* ---------- Header: đăng nhập / đăng xuất ---------- */
  async function setupAuthSlot() {
    const slot = document.getElementById('authSlot');
    if (!slot || !window.dsSupabase) return;
    const session = await getSession();
    if (!session) return;
    slot.innerHTML = '<button class="link-btn" id="logoutBtn">Đăng xuất</button>';
    document.getElementById('logoutBtn').addEventListener('click', async () => {
      await window.dsSupabase.auth.signOut();
      location.href = 'index.html';
    });
  }


  /* ---------- Mua ngay: tạo đơn 1 sản phẩm rồi sang trang QR ---------- */
  async function buyNow(productId, button) {
    if (!window.dsSupabase) return toast('Website chưa kết nối Supabase nên chưa mua được.');
    const session = await getSession();
    if (!session) {
      const here = location.pathname.split('/').pop() + location.search;
      location.href = 'login.html?next=' + encodeURIComponent(here);
      return;
    }
    if (button) button.disabled = true;
    const { data: profile } = await window.dsSupabase.from('profiles').select('full_name').eq('id', session.user.id).maybeSingle();
    const email = session.user.email || '';
    const name = (profile && profile.full_name) || email.split('@')[0] || 'Khách hàng';
    const { data, error } = await window.dsSupabase.rpc('create_order', {
      p_items: [{ product_id: productId, quantity: 1 }],
      p_customer_name: name,
      p_customer_email: email
    });
    if (button) button.disabled = false;
    if (error) return toast(error.message || 'Không tạo được đơn hàng.');
    location.href = `pay.html?order=${encodeURIComponent(data)}`;
  }

  /* ---------- Sự kiện chung ---------- */
  document.addEventListener('click', async (e) => {
    const add = e.target.closest('[data-add]');
    if (add) {
      const id = add.dataset.add;
      const cart = getCart();
      if (cart.includes(id)) return toast('Sản phẩm đã có trong giỏ.');
      cart.push(id);
      setCart(cart);
      toast('Đã thêm vào giỏ hàng.');
    }
    const buyBtn = e.target.closest('[data-buy]');
    if (buyBtn) buyNow(buyBtn.dataset.buy, buyBtn);
    const rem = e.target.closest('[data-remove]');
    if (rem) {
      setCart(getCart().filter((id) => id !== rem.dataset.remove));
      renderCart();
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    updateCartCount();
    renderFeatured();
    renderStore();
    renderProduct();
    renderCart();
    setupAuthSlot();

    document.getElementById('searchInput')?.addEventListener('input', renderStore);
    document.getElementById('sortSelect')?.addEventListener('change', renderStore);
    document.querySelectorAll('input[name="category"],input[name="price"]').forEach((x) => x.addEventListener('change', renderStore));
    const cat = new URLSearchParams(location.search).get('category');
    if (cat) {
      const radio = document.querySelector(`input[name="category"][value="${CSS.escape(cat)}"]`);
      if (radio) { radio.checked = true; renderStore(); }
    }
    document.getElementById('menuToggle')?.addEventListener('click', () => document.querySelector('.nav')?.classList.toggle('open'));
  });

  window.DS = { money, esc, toast, getSession, loadProducts, getCart, setCart, cartLines, CATEGORIES };
})();
