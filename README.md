
## Cấu trúc
- `*.html`, `assets/` — giao diện (HTML/CSS/JS thuần, không cần build).
- `api/` — hàm server cho Vercel (webhook SePay, thông tin thanh toán, cấp link tải).
- `supabase/` — cài mới chạy theo thứ tự: `schema.sql`, `orders-migration.sql`, `seed-products.sql`. Nâng cấp từ bản có ví: chạy lại `orders-migration.sql`, rồi `remove-wallet.sql`.
- `.env.example` — danh sách biến môi trường cần đặt trên Vercel.
