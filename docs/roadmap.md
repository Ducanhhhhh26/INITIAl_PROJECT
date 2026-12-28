# Lộ trình sáu tuần

| Tuần | Mục tiêu dự kiến |
| --- | --- |
| 1 | Hoàn thiện scaffold, chốt phạm vi, quyền và mô hình dữ liệu |
| 2 | Auth, user, product, warehouse và luồng CRUD cơ bản |
| 3 | Tiếp nhận và xuất kho, tồn theo kho/SKU, kiểm thử transaction |
| 4 | Supplier, purchasing và quy trình nhận đơn mua |
| 5 | Hoàn thiện ghi audit P0 và tích hợp màn hình MVP. Thực hiện dashboard và tra cứu audit P1 nếu đủ năng lực. |
| 6 | Kiểm thử end-to-end, sửa lỗi, tài liệu demo và nghiệm thu |

Giai đoạn khởi tạo đã thiết lập nền tảng kỹ thuật. Ưu tiên từng sprint và tiêu chí nghiệm thu nghiệp vụ cần được xác nhận trước khi triển khai.

Phạm vi và điều kiện nghiệm thu theo [SRS](business/SRS.md). Kiểm thử quyền, transaction và concurrency đi cùng từng luồng P0.

## Bổ sung Phase 1.3.1 · Frontend mock

Sau tra cứu tồn kho, bổ sung quản lý barcode, quét và nhập Excel/CSV cho DRAFT nhập, xuất (FR-015/016). Kiểm tra bàn phím mô phỏng riêng với phần cứng USB. Ghi sổ, transaction và kiểm thử đồng thời của tuần 3 vẫn là hạng mục riêng.

## 28/12/2026 · Tuần 2

API-001–016, V2 identity và V3 catalog đã qua kiểm thử local. Xem [bằng chứng](reports/week2-integration-report.md). Tuần 3 bắt đầu từ SF-011, dự kiến V4. Giữ các luồng tồn kho và phiếu nháp ở preview đến khi có API thực.
