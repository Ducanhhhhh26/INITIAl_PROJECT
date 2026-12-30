# ADR 0003 · Ghi sổ nguyên tử và khóa tồn kho

**Trạng thái** Đề xuất kỹ thuật cho BR-002, BR-004 đến BR-009 và BR-013/014. Chờ OQ-005 về phản hồi lặp và OQ-006 về audit.

## Bối cảnh

Hai phiếu khác nhau có thể tranh cùng tồn. Hai yêu cầu cũng có thể ghi cùng phiếu hoặc nhận cùng PO. Khóa riêng phiếu không bảo vệ số dư giữa các phiếu. Chỉ khóa balance không chặn nhận trùng.

## Quyết định đề xuất

Một transaction PostgreSQL trong Modular Monolith. Purchasing sở hữu lần nhận và gọi Stock, Stock gọi Inventory. Chỉ Stock tạo movement. Khóa ghi header trước, sau đó khóa từng balance theo thứ tự xác định, kể cả khi phải tạo cặp mới. Dùng version để phát hiện nội dung DRAFT cũ. Áp dụng quy trình ở [Database Design](../design/database.md#4-giao-dịch-và-khóa) và giữ UQ trên nguồn movement, phiếu nhận và dòng PO. Không cho client tự gắn PO vào phiếu nhập trực tiếp.

V7 cấp mã PN, PX hoặc PO khi tạo chứng từ. Bộ đếm theo loại và ngày tạo dùng cùng transaction với chứng từ, kể cả phiếu nhập sinh khi nhận PO. Nếu transaction thất bại, PostgreSQL hoàn tác cả lần tăng bộ đếm. UUID vẫn là khóa dùng để liên kết và khóa bản ghi.

Dùng ID tài nguyên và trạng thái làm căn cứ chống ghi sổ hoặc nhận trùng. Đề xuất 409 cho lần lặp, cho phép đọc lại kết quả sau xác thực. Chọn ghi audit thành công trong transaction nguồn và rollback nếu ghi audit bắt buộc thất bại, chờ phê duyệt OQ-006. Lỗi vận hành ghi riêng sau rollback.

## Phương án đã cân nhắc

Khóa lạc quan trên balance cần chạy lại toàn bộ giao dịch khi cạnh tranh, gồm nhiều dòng và PO. Khóa bi quan dễ kiểm chứng trong phạm vi sáu tuần nhưng tăng thời gian chờ. Không gọi mạng khi giữ khóa. Không cần distributed lock vì toàn bộ thay đổi nằm trong cùng PostgreSQL.

## Hệ quả

Giảm nguy cơ deadlock bằng thứ tự khóa, vẫn phải xử lý timeout và deadlock. Đo thời gian chờ ở SKU nóng. TN-003 và TC-006/007/011 phải kiểm tra cả kết quả commit lẫn dữ liệu không được tồn tại sau rollback. Kiểm tra TC-012 riêng khi lỗi audit.

## Áp dụng cho phiếu trực tiếp tuần 3

Ngày 28/12/2026, API-022 áp dụng khóa header, khóa tồn theo thứ tự SKU, 409 cho lần ghi lặp và rollback khi audit thất bại theo phạm vi tuần 3. Đã kiểm tra trên PostgreSQL 17 trong PostgresIntegrationTest. Quy tắc nhận PO, thời hạn lưu audit và chính sách ngoài phiếu trực tiếp vẫn chờ quyết định riêng.

## Nhận PO tuần 4

Orders.receive khóa PO bằng FOR UPDATE, kiểm tra kho, trạng thái, version và toàn bộ số lượng theo ID dòng. Documents.receive yêu cầu transaction đang hoạt động. Stock tạo phiếu IN có liên kết nguồn, ghi sổ bằng luồng tuần 3 và trả ID phiếu. Purchasing chuyển trạng thái sang RECEIVED và ghi audit trước commit. Khi nhận đồng thời, transaction đến sau đọc lại trạng thái dưới khóa và trả 409. OQ-004 yêu cầu MANAGER duyệt khác người lập và có quyền kho. OQ-009 buộc SKU duy nhất trên PO ở cả validation và UNIQUE. Phiếu trực tiếp giữ chính sách gộp tuần 3.
