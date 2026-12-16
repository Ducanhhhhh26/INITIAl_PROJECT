# ADR 0002 · JWT và thu hồi phiên

**Trạng thái** JWT và Spring Security theo stack SF-003. Thiết kế vòng đời phiên đề xuất, chờ OQ-001.

## Bối cảnh

FR-001 yêu cầu đăng xuất chỉ kết thúc phiên hiện tại. FR-002 và NFR-001 yêu cầu kiểm soát quyền theo kho tại backend. JWT tự chứa chỉ được kiểm tra chữ ký sẽ còn hiệu lực đến khi hết hạn và có thể mang quyền cũ.

## Quyết định đề xuất

- Xác thực mật khẩu bằng PasswordEncoder băm thích ứng có salt, đề xuất BCrypt với chi phí đo trên máy triển khai. Dùng cùng phản hồi cho sai tài khoản, mật khẩu và tài khoản bị khóa. Không tự viết thuật toán JWT. Scaffold hiện có Spring Security, cần kiểm tra hỗ trợ JOSE và xin duyệt nếu phải bổ sung thư viện trước khi triển khai.
- Backend phát JWT ký bằng khóa riêng, đề xuất RS256 với danh sách thuật toán cho phép cố định. Kiểm chữ ký bằng khóa công khai tin cậy, giới hạn kid trong tập khóa cấu hình, kiểm iss, aud, sub, jti, iat, exp và loại access token theo [RFC 8725](https://www.rfc-editor.org/rfc/rfc8725.html). Không lấy quyền hiện hành từ claim. Đề xuất TTL 15 phút cấu hình được. Chưa đưa refresh token vào MVP.
- Lưu jti, user_id và thời hạn trong [auth_sessions](../design/database.md#auth_sessions). Từ chối nếu thiếu phiên, khác chủ thể, đã thu hồi, hết hạn hoặc tài khoản khóa. Đọc quyền mới cho mỗi yêu cầu sau commit thay đổi quyền. Khi khóa tài khoản, đề xuất thu hồi các phiên qua service auth trong cùng giao dịch. Để tránh vòng user → auth → user, orchestration đặt ở auth cho API-006, gọi user cập nhật rồi auth thu hồi. Khi tạo phiên, khóa cùng hàng users và kiểm tra lại trạng thái trước khi lưu. Đăng xuất chỉ đánh dấu revoked_at theo jti của principal.
- SPA giữ access token trong bộ nhớ, gửi Bearer qua HTTPS. Không dùng cookie xác thực, HTTP Basic hoặc session tự gửi cho các API này. Chỉ loại trừ CSRF cho chuỗi API thuần Bearer sau khi kiểm chứng không có credential trình duyệt tự đính kèm. Giữ bảo vệ cho chuỗi khác, đánh giá lại trước mọi thay đổi dùng cookie. Cùng origin trong triển khai, không bật CORS rộng.

## Hệ quả và kiểm tra

Tăng truy vấn và phải đăng nhập lại khi tải lại trang hoặc hết hạn. Đổi lại có thể vô hiệu hóa đúng phiên mà không cần dịch vụ bên ngoài. Không ghi token vào log hay database. TN-001/002 thử chữ ký sai, thuật toán ngoài danh sách, sai issuer/audience, hết hạn, dùng lại sau logout, hai phiên cùng tài khoản, khóa và gỡ kho B trong khi giữ kho A. Chính sách dọn bản ghi hết hạn cần chốt khi thiết kế vận hành.
