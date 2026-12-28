# Tuần 4 · Nhà cung cấp và mua hàng

Bản local ngày 28/12/2026 trên nền tuần 3 chưa commit, HEAD fcf2182. Flyway đã áp dụng và validate V5 trên dev sau khi Testcontainers đạt.

| Phạm vi | Local | Bằng chứng |
| --- | --- | --- |
| FR-009, API-024–026 | PASS | ADMIN tạo, đổi tên, MANAGER đọc, chặn xóa và ghi sai quyền |
| FR-010, API-027–032 | PASS | Lưu và sửa nháp, từ chối version cũ, trình và duyệt đúng thứ tự, chưa tăng tồn |
| FR-011, API-033 | PASS | Nhận đủ hai dòng, chặn nhận thiếu, chặn kho ngoài quyền, retry và hai request đồng thời chỉ sinh một phiếu và hai movement |
| V5 PostgreSQL | PASS | Testcontainers chạy V1–V5, mô phỏng lỗi ghi movement thứ hai rồi thử lại thành công |
| Frontend REST | PASS | Chrome tạo nhà cung cấp, manager1 lập và trình, manager2 duyệt, staff1 nhận 17. Đọc lại trạng thái và tồn sau restart |
| CI remote, production, tải lớn, thiết bị di động tuần 4 | NOT VERIFIED | Chưa chạy |

## Thay đổi và cách kiểm tra

- Backend thêm V5__purchasing.sql, module supplier và purchasing, cập nhật SecurityConfig, Documents, PostgresIntegrationTest, ChromeStockQa và thêm OrderInputTest. Xem [giao dịch nhận](../adr/0003-stock-transactions.md) và [hợp đồng](../design/api.md).
- Frontend thêm Purchasing.tsx, nối AppRoutes.tsx và thêm qa/week4.mjs. STAFF chỉ thấy PO đã duyệt trong kho được cấp và không nhận supplierId. Nhận hàng dùng toàn bộ dòng đã duyệt, yêu cầu người dùng xác nhận.
- gradlew.bat build test integrationTest đạt 6 unit và 12 integration, 0 lỗi, 0 bỏ qua. Xem backend/build/test-results và D:\DevCache\sf4build.log.
- gradlew.bat chromeStockQa đạt tuần 2, 3, 4 trước và sau restart. Xem D:\DevCache\sf4chrome.log. Cách cấu hình trong [test plan](../testing/test-plan.md#qa-tuần-3).
- TypeScript, npm run build, lint, format:check và git diff --check đạt.

## Chốt tuần 4

OQ-004 và OQ-009 đã được duyệt. API-032 từ chối người lập tự duyệt và MANAGER ngoài kho với 403. API-027/030 trả 422 khi trùng skuId. OQ-009 giữ quy tắc gộp SKU riêng cho phiếu trực tiếp. MVP chưa hỗ trợ hủy hoặc từ chối PO.

Hai MANAGER seed mặc định có phạm vi riêng. QA cấp thêm các kho của manager1 cho manager2 và đọc lại quyền để xác nhận có kho chung. Không đổi quyền dev. PostgresIntegrationTest.purchaseReceiptIsAtomicAndUnique kiểm tra quyền, SKU trùng, rollback, hai người nhận cùng lúc, một phiếu và đúng một audit cho mỗi lần trình, duyệt, ghi sổ, nhận PO.

Ngày 28/12/2026, PostgreSQL 17.12 trên dev chuyển V4 sang V5 bằng supplyflow_migrator. Flyway validate thành công cả 5 migration. Đối chiếu trước và sau giữ 6 user, 3 kho, 6 liên kết kho, 10 sản phẩm, 20 SKU. Không có phiên, audit, balance, phiếu, dòng phiếu hay movement. Ba bảng suppliers, purchase_orders, purchase_order_items đều rỗng. Không seed dev. Xem thêm [kiểm thử liên pha](week5-report.md).
