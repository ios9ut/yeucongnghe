-- Sản phẩm mẫu để xem thử. Sửa/xóa tùy ý trong Table Editor hoặc trang Quản trị.
-- Các sản phẩm này chưa có file: muốn khách tải được, hãy upload file vào bucket "products"
-- rồi điền đường dẫn vào cột file_path.
insert into public.products (name, slug, description, category, price_vnd, old_price_vnd, badge) values
('Nova Portfolio Template','nova-portfolio-template','Giao diện portfolio responsive cho developer và freelancer, gồm HTML, CSS, JavaScript dễ chỉnh sửa.','code',129000,179000,'Bán chạy'),
('Bộ prompt cho người làm nội dung','bo-prompt-noi-dung','Bộ prompt có cấu trúc để lên ý tưởng, viết bài và lên kế hoạch nội dung.','ai',79000,99000,null),
('Minimal Icon Collection','minimal-icon-collection','Bộ icon tối giản đồng bộ nét, dùng cho website và ứng dụng.','design',59000,null,'Mới'),
('JavaScript cho người mới','javascript-cho-nguoi-moi','Tài liệu nhập môn JavaScript, có ví dụ thực hành.','learn',0,null,'Miễn phí'),
('Pixel Game UI Pack','pixel-game-ui-pack','Bộ thành phần giao diện phong cách pixel cho game 2D và prototype.','design',99000,129000,null),
('Landing Page Source Code','landing-page-source-code','Mẫu landing page nhẹ, dễ triển khai, có sẵn các phần giới thiệu sản phẩm cơ bản.','code',159000,null,null),
('Quy trình làm video ngắn','quy-trinh-video-ngan','Quy trình từ ý tưởng, kịch bản đến danh sách cảnh quay cho video ngắn.','ai',119000,149000,null),
('Sổ tay công việc dạng số','so-tay-cong-viec','Mẫu sổ tay để ghi ý tưởng, theo dõi dự án và việc cần làm.','learn',49000,null,null)
on conflict (slug) do nothing;
