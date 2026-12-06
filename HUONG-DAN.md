# Hướng dẫn sử dụng DigitalStore v1.4

## 1. Bản này có gì mới

**Thanh toán tự động khi chuyển khoản**

1. Khách bấm **Mua ngay** ở sản phẩm (hoặc thêm vào giỏ rồi *Tạo đơn và thanh toán*). Chưa đăng nhập thì được chuyển sang trang đăng nhập rồi quay lại.
2. Server tạo đơn (giá lấy từ database, không tin giá từ trình duyệt) và một mã dạng `DS` + 10 ký tự, ví dụ `DS1A2B3C4D5E`.
3. Trang `pay.html` hiện QR VietQR đã điền sẵn số tiền và nội dung chuyển khoản.
4. Khách chuyển khoản. SePay phát hiện tiền vào và gọi `/api/sepay/webhook`.
5. Server kiểm tra API key, đúng tài khoản nhận, giao dịch là tiền vào, mã đơn khớp, **số tiền khớp chính xác**, giao dịch chưa xử lý. Tất cả đúng thì đơn chuyển sang *Đã thanh toán*.
6. Trang của khách tự cập nhật (kiểm tra mỗi 4 giây). Khách vào *Đơn hàng* và bấm *Tải xuống*: server cấp link có hạn 5 phút.

Ví dụ: khách mua sản phẩm 100.000đ thì QR có đúng 100.000đ. Chuyển xong, sản phẩm tự hiện trong *Lịch sử mua hàng* (trang Đơn hàng). **Đã bỏ tính năng ví nạp tiền.** Đơn 0đ tự hoàn tất, trang quản trị đọc dữ liệu thật.

**Giao diện:** bỏ nền tím phát sáng, khối 3D, thẻ nổi, số liệu giả, nút EN dịch dở, chữ nhỏ 8–10px và các câu quảng cáo chung chung. Thay bằng nền sáng, một màu nhấn, chữ 16px, nội dung nói đúng việc cửa hàng làm. Muốn đổi màu: sửa `--accent` ở đầu `assets/css/style.css`.

## 2. Chuẩn bị

- Tài khoản [Supabase](https://supabase.com), [Vercel](https://vercel.com), GitHub.
- Tài khoản [SePay](https://my.sepay.vn) đã liên kết tài khoản ngân hàng nhận tiền. Muốn thử không dùng tiền thật: sandbox tại my.dev.sepay.vn (cần liên hệ SePay kích hoạt).

## 3. Cài đặt Supabase

1. Tạo project. Vào **SQL Editor**, chạy lần lượt (dán toàn bộ nội dung từng file, bấm Run):
   1. `supabase/schema.sql`
   2. `supabase/orders-migration.sql`
   3. `supabase/seed-products.sql` (sản phẩm mẫu, bỏ qua nếu muốn tự nhập)

   **Đang chạy bản cũ có ví?** Chạy lại `orders-migration.sql`, rồi chạy `supabase/remove-wallet.sql` để xóa bảng ví. File này sẽ từ chối chạy nếu còn khách có số dư > 0 (hãy hoàn tiền cho họ trước). Đơn hàng cũ không bị ảnh hưởng.
2. **Project Settings → API**: lấy *Project URL* và *anon key*, dán vào `assets/js/supabase-config.js`. Đây là khóa công khai nên để trong file được. **Không** dán `service_role` vào file này.
3. **Authentication → URL Configuration**: Site URL là tên miền Vercel của bạn.
4. Đăng ký tài khoản trên website, rồi chạy SQL sau để thành admin (thay email):

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'EMAIL_CUA_BAN');
```

## 4. Thêm sản phẩm và file

- Vào `/admin/index.html` (đăng nhập bằng tài khoản admin) hoặc Supabase → Table Editor → `products`.
- File sản phẩm: **Storage → bucket `products`** (đã tạo sẵn, riêng tư) → Upload. Ví dụ upload `nova/nova.zip`.
- Điền đúng đường dẫn `nova/nova.zip` vào cột `file_path` của sản phẩm (hoặc ô tương ứng trong trang quản trị).
- Sản phẩm chưa có `file_path` thì khách đã thanh toán sẽ thấy thông báo "chưa có file".
- Muốn ẩn sản phẩm: bấm *Ẩn* ở trang quản trị (không xóa, đơn cũ vẫn giữ).

## 5. Triển khai lên Vercel

1. Đẩy toàn bộ thư mục lên GitHub (giữ `api/` và `supabase/` ở thư mục gốc).
2. Vercel → Add New Project → chọn repo. Framework: **Other**, Root Directory `./`, không cần build command.
3. **Settings → Environment Variables**, thêm (xem `.env.example`):

| Biến | Giá trị |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (chỉ để ở Vercel) |
| `SEPAY_WEBHOOK_API_KEY` | chuỗi ngẫu nhiên bạn tự đặt, chỉ chữ và số |
| `BANK_CODE` | tên ngắn ngân hàng theo [qr.sepay.vn/banks.json](https://qr.sepay.vn/banks.json), ví dụ `Vietcombank`, `MBBank` |
| `BANK_ACCOUNT` | số tài khoản nhận tiền |
| `BANK_NAME`, `BANK_ACCOUNT_NAME` | tên ngân hàng và tên chủ tài khoản để hiển thị |
| `QR_MEMO_PREFIX` | tùy chọn, ví dụ `SEVQR` nếu ngân hàng của bạn yêu cầu (VietinBank cá nhân) |
| `PAYMENT_MODE` | để `disabled` khi thử giao diện, đổi `sepay` khi muốn nhận tiền |

4. Sửa biến xong phải **Redeploy** thì mới có hiệu lực.

## 6. Cấu hình SePay

1. **Công ty → Cấu hình chung → Cấu trúc mã thanh toán**: đặt tiền tố là `DS`. Việc này giúp SePay tự tách mã khỏi nội dung dài mà ngân hàng ghép thêm.
2. **WebHooks → Thêm webhooks**:
   - Gọi đến URL: `https://TEN-MIEN-CUA-BAN/api/sepay/webhook`
   - Sự kiện: chỉ tiền vào.
   - Chứng thực: **API Key**, dán đúng giá trị của `SEPAY_WEBHOOK_API_KEY`. Kiểu nội dung: JSON.
   - Bật thử lại khi server trả lỗi.
3. Server trả `{"success": true}` thì SePay tính là thành công; trường `id` của SePay được dùng để chống xử lý trùng.

## 7. Kiểm thử trước khi nhận tiền thật

1. **Tắt an toàn**: khi `PAYMENT_MODE` chưa là `sepay`, trang thanh toán báo chưa bật và `/api/orders/info` trả 503.
2. **Giả lập webhook, không cần tiền thật** (đặt `PAYMENT_MODE=sepay`; `accountNumber` phải trùng `BANK_ACCOUNT`; mã lấy ở trang *Đơn hàng*):

```bash
curl -X POST https://TEN-MIEN/api/sepay/webhook \
  -H "Authorization: Apikey GIA_TRI_SEPAY_WEBHOOK_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"id":900001,"transferType":"in","transferAmount":129000,"accountNumber":"SO_TAI_KHOAN","content":"DS1A2B3C4D5E","referenceCode":"TEST1"}'
```

   Đơn phải chuyển sang *Đã thanh toán*. Gửi lại đúng lệnh đó, đơn không bị xử lý lần hai. Gửi sai API key phải nhận 401. Gửi sai số tiền: đơn giữ nguyên.
3. **Chuyển khoản thật số nhỏ**: tạo đơn sản phẩm rẻ nhất, quét QR, chuyển, xem trang tự báo thành công, rồi tải file thử.
4. **Phân quyền**: dùng 2 tài khoản khách, khách này không xem được đơn của khách kia; khách thường vào `/admin` bị từ chối.

## 8. Khi có sự cố

Xem bảng `bank_webhook_events` trong Supabase (Table Editor), cột `processing_status`:

| Trạng thái | Nghĩa là | Việc cần làm |
|---|---|---|
| `credited` | Đã xử lý xong | Không |
| `amount_mismatch` | Khách chuyển sai số tiền | Hoàn tiền cho khách hoặc xử lý thủ công |
| `unmatched` | Không tìm thấy mã trong nội dung | Khách ghi sai nội dung: đối chiếu thủ công |
| `already_processed` | Khách chuyển lần 2 cho cùng một đơn | Hoàn tiền phần dư |
| `ignored` | Giao dịch tiền ra | Không |

Xác nhận thủ công một đơn (sau khi bạn đã tự kiểm tra tiền đã vào):

```sql
update public.orders set status='paid', paid_at=now(), payment_provider='manual'
where payment_code = 'DS1A2B3C4D5E' and status = 'pending';
```

- QR không hiện hoặc sai ngân hàng: kiểm tra `BANK_CODE` đúng tên trong banks.json và đã Redeploy.
- Khách chuyển rồi mà đơn không đổi: xem *Nhật ký webhook* trên SePay (mã HTTP) và log hàm trên Vercel. Lỗi 401 nghĩa là API key hai bên khác nhau.
- Báo thiếu biến môi trường: một biến trong mục 5 chưa đặt hoặc chưa Redeploy.
- Tải file báo lỗi: kiểm tra tên bucket (`products`) và `file_path` khớp chính xác, phân biệt hoa thường.

## 9. Lưu ý quan trọng

- Webhook chỉ nhận **đúng số tiền** của đơn. Khách chuyển thừa hoặc thiếu sẽ không tự xác nhận (xem bảng mục 8).
- Mỗi sản phẩm số chỉ mua một lần trong một đơn.
- Đơn chờ thanh toán không tự hết hạn; mã vẫn dùng được khi khách chuyển muộn.
- Không giữ tiền của khách: mỗi đơn trả trực tiếp bằng QR nên không phát sinh vấn đề ví điện tử. Dù vậy hãy hỏi SePay và người tư vấn pháp lý về mô hình bán hàng và nhận tiền của bạn trước khi vận hành thật.
- Không đưa `SUPABASE_SERVICE_ROLE_KEY`, `SEPAY_WEBHOOK_API_KEY` hay mật khẩu ngân hàng vào mã nguồn, GitHub hoặc chat.
