# DigitalStore v1.4

Cửa hàng sản phẩm số: đăng ký/đăng nhập (Supabase Auth), giỏ hàng, đặt hàng, thanh toán chuyển khoản
qua QR với xác nhận tự động bằng webhook SePay, tải file bằng link có hạn, trang quản trị. Không có ví: mua sản phẩm nào thì trả đúng số tiền sản phẩm đó bằng QR.

**Đọc `HUONG-DAN.md` để cài đặt và sử dụng từng bước.**

## Cấu trúc
- `*.html`, `assets/` — giao diện (HTML/CSS/JS thuần, không cần build).
- `api/` — hàm server cho Vercel (webhook SePay, thông tin thanh toán, cấp link tải).
- `supabase/` — cài mới chạy theo thứ tự: `schema.sql`, `orders-migration.sql`, `seed-products.sql`. Nâng cấp từ bản có ví: chạy lại `orders-migration.sql`, rồi `remove-wallet.sql`.
- `.env.example` — danh sách biến môi trường cần đặt trên Vercel.
