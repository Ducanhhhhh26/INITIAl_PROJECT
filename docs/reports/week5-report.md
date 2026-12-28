# SupplyFlow · Tuần 5

Ngày 28/12/2026 · Kiểm chứng local · HEAD fcf2182, các thay đổi tuần 3–5 chưa commit.

## Phạm vi

[Roadmap](../roadmap.md) quy định ghi audit P0 và tích hợp màn hình MVP. [SRS](../business/SRS.md) xếp ghi audit FR-012 vào P0, dashboard FR-013 và tra cứu audit FR-014 vào P1. Roadmap trong repo không gán mã SF riêng cho từng việc tuần 5. Báo cáo dùng mã FR và API có trong tài liệu.

| Hạng mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| FR-009–011 · Chốt tuần 4 | PASS | OQ-004, OQ-009, phân quyền, rollback và tranh chấp nhận PO. Xem [tuần 4](week4-purchasing-report.md) |
| FR-012 · Ghi audit | PASS | Changes chỉ nhận action trong enum và UUID. Loại đối tượng được xác định theo action. Ghi trong transaction nguồn, không nhận nội dung form, mật khẩu hay JWT |
| FR-005 · Theo dõi tồn | PASS | Tồn thấp khi nhỏ hơn ngưỡng, bằng ngưỡng hết cảnh báo. Chưa đặt trả null. UI REST cho phép lọc hết hàng cả khi chưa đặt ngưỡng và giữ nhãn chưa cấu hình |
| FR-006–008 · Tích hợp nhập, xuất, lịch sử | PASS | Chrome và SQL trên cùng dữ liệu QA, kiểm tra cả sau khi khởi động lại JAR |
| FR-013, FR-014 · API-034–036 | BLOCKED | Hợp đồng yêu cầu duyệt P1. Chưa mở Dashboard REST, danh sách hoặc chi tiết audit. Chưa có kiểm thử qua các màn hình này |
| Ghi ngưỡng kho–SKU | BLOCKED | OQ-003 chưa chốt quyền ghi. API-017 chỉ đọc. Ngưỡng thử nghiệm do fixture PostgreSQL đặt |
| Báo cáo kỳ, xuất báo cáo và số liệu mở rộng | NOT VERIFIED | Chưa triển khai vì chưa thuộc hợp đồng MVP. Excel/CSV đã kiểm thử là nhập tệp vào phiếu |

## API và migration

Tuần 4 đã có API-024–033 và V5. Đã áp dụng V5 vào dev bằng Flyway sau khi đạt trên PostgreSQL độc lập. Tuần 5 P0 không cần thêm endpoint hay migration. Quyền runtime với audit_logs vẫn chỉ INSERT. Kiểm tra dữ liệu audit dùng kết nối migration của Testcontainers. Không sửa V1–V5, không thay .env hay cấp thêm quyền dev.

## Kiểm thử xuyên suốt

Chrome tạo nhà cung cấp, manager1 lập và trình PO tại kho Hà Nội, manager2 có quyền chung duyệt, staff1 nhận đủ. QA dùng SKU SF-00001-S, barcode 00001. Trình và duyệt không đổi tồn. Khi nhận, chỉ phiếu IN liên kết PO làm tăng tồn.

| Nghiệp vụ | Nhập | Xuất | Tồn |
| --- | ---: | ---: | ---: |
| Đầu thử nghiệm | 0 | 0 | 0 |
| Nhận PO | 100 | 0 | 100 |
| Nhập trực tiếp | 50 | 0 | 150 |
| Xuất trực tiếp | 0 | 30 | 120 |

ChromeStockQa.verifyLedger kiểm tra số dư 120 và tổng có dấu 120, 3 phiếu POSTED khác nhau, 3 movement, đúng 1 phiếu nguồn PO. Đối chiếu STOCK_POSTED theo chứng từ, kho và người ghi, cùng 1 PO_RECEIVED. Kiểm tra lại trên cùng PostgreSQL sau restart. Không cộng thêm số lượng từ PO. Đây là đối chiếu dữ liệu QA, chưa phải tính năng báo cáo kỳ.

## Bằng chứng chạy lại

| Lệnh hoặc kịch bản | Kết quả |
| --- | --- |
| Java 21.0.6, gradlew.bat clean build test integrationTest chromeStockQa | PASS · BUILD SUCCESSFUL, 6 unit và 12 integration, 0 lỗi, 0 bỏ qua. XML trong backend/build/test-results, log D:\DevCache\sf5chrome.log |
| PostgreSQL 17.12 Testcontainers và Flyway | PASS · V1–V5. Test quyền kho, STAFF không kho, tự duyệt, duyệt kho khác, SKU trùng, version, hai yêu cầu đồng thời và lỗi lưu dòng thứ hai |
| Chrome REST tuần 2–4 | PASS · Tạo danh mục, quyền, barcode, CSV, XLSX, DRAFT, nhận PO, nhập xuất, lịch sử và persistence. Phiếu nhập, xuất, tồn và lịch sử kiểm tra chiều rộng 1440, 768, 390, 320 px |
| Node 22.24.0, npm run build, tsc --noEmit, npm run lint, npm run format:check | PASS |
| qa/barcode.test.mjs và qa/check-input.mjs | PASS · 2 test Code 39, 30 ca Smart Stock Input, nhập và xuất preview trên 4 chiều rộng |
| git diff --check | PASS |

Đã sửa lỗi chọn nhầm bộ lọc kho khi Chrome chuyển trang, giới hạn selector vào form phiếu. Đã sửa import Java cho action audit và chạy lại toàn bộ build. Không còn FAIL trong lượt cuối.

## Giới hạn và tuần 6

NOT VERIFIED gồm CI từ xa, production, tải lớn, máy quét USB vật lý và toàn bộ giao diện mua hàng ở kích thước nhỏ. Tuần 6 dự kiến nghiệm thu P0, kiểm tra môi trường triển khai, đối chiếu bằng chứng và hoàn thiện demo. Chưa triển khai tuần 6.
