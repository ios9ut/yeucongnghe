/* Đăng nhập / đăng ký bằng Supabase Auth. Chỉ chạy khi đã cấu hình Supabase. */
(() => {
  const message = (form, text, error = false) => {
    let el = form.querySelector('.msg');
    if (!el) {
      el = document.createElement('p');
      form.appendChild(el);
    }
    el.className = 'msg ' + (error ? 'error' : 'ok');
    el.textContent = text;
  };

  // Chỉ cho phép quay lại một trang .html trong cùng site (tránh chuyển hướng ra ngoài).
  function nextUrl() {
    const next = new URLSearchParams(location.search).get('next') || '';
    return /^[a-z0-9-]+\.html(\?[\w=&%-]*)?$/i.test(next) ? next : 'index.html';
  }

  document.addEventListener('DOMContentLoaded', () => {
    const client = window.dsSupabase;
    const login = document.getElementById('loginForm');
    const register = document.getElementById('registerForm');

    if (!client) {
      [login, register].forEach((f) => f && message(f, 'Website chưa được cấu hình Supabase nên chưa đăng nhập được.', true));
      return;
    }

    if (login) {
      login.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = login.querySelector('button');
        button.disabled = true;
        const fd = new FormData(login);
        const { error } = await client.auth.signInWithPassword({ email: fd.get('email'), password: fd.get('password') });
        button.disabled = false;
        if (error) return message(login, 'Email hoặc mật khẩu không đúng.', true);
        message(login, 'Đăng nhập thành công…');
        setTimeout(() => { location.href = nextUrl(); }, 500);
      });
    }

    if (register) {
      register.addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = register.querySelector('button');
        button.disabled = true;
        const fd = new FormData(register);
        const { data, error } = await client.auth.signUp({
          email: fd.get('email'),
          password: fd.get('password'),
          options: { data: { full_name: fd.get('name') } }
        });
        button.disabled = false;
        if (error) return message(register, error.message, true);
        message(register, data.session
          ? 'Tạo tài khoản thành công.'
          : 'Đã gửi email xác nhận. Hãy kiểm tra hộp thư rồi đăng nhập.');
        if (data.session) setTimeout(() => { location.href = nextUrl(); }, 700);
      });
    }
  });
})();
