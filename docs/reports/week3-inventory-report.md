# SupplyFlow · Báo cáo tuần 3

28/12/2026 · D:\SupplyFlow · feat/week2-backend-integration · Nền fcf2182

## Kết quả

| Task | Kết quả local | Bằng chứng |
| --- | --- | --- |
| SF-011 · Tồn kho | PASS | API-017, scope trước count và phân trang, tìm kiếm, kiểm tra 4 < 5 và 5 = 5, cộng đủ hai phiếu cùng cặp mới |
| SF-012 · Phiếu trực tiếp | PASS | API-018–022, DRAFT lưu lại qua PostgreSQL, IN và OUT theo roadmap tuần 3, version và trạng thái, khóa và rollback |
| SF-013 · Biến động | PASS | API-023, đối chiếu tổng có dấu, người ghi, nguồn và thời gian. Audit cùng transaction. Runtime không có quyền sửa hoặc xóa movement |
| SF-014 · Frontend REST | PASS | Chrome nhập tay, barcode có số 0 đầu, CSV lỗi và hợp lệ, XLSX, gộp SKU, xóa và sửa dòng, mở lại sau đăng nhập, giữ phiếu khi 409, xác nhận và đọc nguồn |
| SF-015 · Kiểm thử | PASS | 5 unit, 11 integration, Chrome REST trước và sau restart, hồi quy tuần 2 và preview |

## PostgreSQL và giao dịch

V4__inventory_and_stock.sql tạo inventory_balances, stock_documents, stock_document_items và stock_movements. PostgreSQL 17 Testcontainers đã chạy V1–V4 thành công trước khi chạy JAR dev trên loopback với seed tắt. Truy vấn flyway_schema_history trên dev cho 1–4 đều success. Cả bốn bảng thuộc supplyflow_migrator. Không thay V1–V3.

Kiểm đếm trước và sau trên dev giữ nguyên 6 tài khoản, 3 kho, 10 sản phẩm, 20 SKU và 0 audit. Bốn bảng mới cùng có 0 dòng. QA dùng PostgreSQL Testcontainers riêng. Project Compose sfweek3qa đã dừng và giữ volume. Không thay .env hay volume dev.

- BR-002–009, BR-010 và ADR 0003 áp dụng cho phiếu trực tiếp. MANAGER và STAFF theo kho. Sửa kiểm tra cả kho cũ và mới. DRAFT chưa tác động tồn. Ghi sổ khóa header FOR UPDATE, kiểm tra trạng thái trước version rồi duyệt SKU theo thứ tự. Khóa chia sẻ SKU, tạo balance nếu thiếu bằng ON CONFLICT DO NOTHING, đọc lại FOR UPDATE và kiểm tra miền số trước khi ghi.
- Mỗi dòng chỉ có một movement. Header POSTED, balance, movement và audit STOCK_POSTED theo BR-016 cùng commit hoặc cùng rollback. Không có API chỉnh tồn trực tiếp. Retry trên cùng ID trả 409. Nếu mất phản hồi tạo DRAFT, tra danh sách trước khi tạo lại vì hai ID khác nhau vẫn là hai phiếu.
- Giữ quy ước hiện có của preview và API cho phiếu trực tiếp. Gộp dòng trùng SKU, cho phép nháp rỗng, cấm ghi phiếu rỗng, số lượng nguyên dương tối đa 9007199254740991. Không đổi mã hoặc đơn vị sau phát sinh. BR-012 dùng tồn nhỏ hơn ngưỡng. Khi chưa đặt ngưỡng, minimumStock và lowStock là null. Chưa có API cấu hình ngưỡng. Các OQ chung về PO, ngưỡng, giới hạn và lưu audit vẫn cần chủ sở hữu xác nhận.

## Bằng chứng kiểm thử

Chạy theo [test plan](../testing/test-plan.md#qa-tuần-3) trên Java 21.0.6, Gradle Wrapper, PostgreSQL 17.12, Node 22.24.0 và Chrome. Kết quả dưới đây ghi nhận lượt cuối sau xử lý lỗi khóa JAR trên Windows và đồng bộ bước chọn tệp tiếp theo với lúc hoàn tất gộp tệp trước.

| Kiểm tra | Kết quả | Quan sát |
| --- | --- | --- |
| gradlew.bat clean build test integrationTest chromeStockQa | PASS | XML trong backend/build/test-results/test và integrationTest, 0 lỗi và 0 bỏ qua. Nhật ký local D:\DevCache\sf3final.log |
| stockLifecycleAndScope, emptyDraftAndOverflowNeverPost | PASS | DRAFT 100 chưa có balance, POSTED 100, retry 409, gộp 20 + 30 thành 50, tồn 150. Từ chối số sai, kho ngoài quyền, SKU thiếu, version cũ, ghi tràn và sửa POSTED |
| concurrentPostingAndReconciliation | PASS | Hai phiếu nhập 3 và 5 cùng thành công, cùng phiếu nhập 2 nhận 201 và 409. Hai phiếu xuất 7 khi có 10 nhận 201 và 409. Tổng 4 movement bằng tồn 3 |
| rollbackSecondLineAndThreshold, secondInboundMovementFailureRollsBackAndCanRetry | PASS | Xuất thiếu ở dòng sau và lỗi lưu movement nhập thứ hai giữ nguyên tồn, DRAFT và lịch sử. Gỡ lỗi mô phỏng rồi retry thành công. Kiểm tra biên from bao gồm, to loại trừ |
| skuIdentityAndStockAuditFailure | PASS | Ép lỗi audit sau khi ghi balance và movement trả 500, không còn dữ liệu dở dang. Kiểm tra mã SKU đã giao dịch và ADMIN bị từ chối |
| Chrome REST · QA 31627 | PASS | Tuần 2 tạo danh mục, kho, user, barcode trùng, STAFF 403. Tuần 3 nhập 100 + 50, xuất 10, đọc lại 140 và 3 movement sau restart JAR. SKU khác kiểm tra cạnh tranh, rollback và scope, gồm STAFF không kho |
| Responsive REST | PASS | Kiểm tra chiều rộng trang nhập, xuất, tồn và lịch sử ở 1440, 768, 390, 320 px |
| npm run build, tsc --noEmit, npm run lint, npm run format:check | PASS | Vite build 128 module, ESLint 0 warning, Prettier đạt |
| Barcode và preview | PASS | barcode.test.mjs 2/2, check-input.mjs 30 ca smart, nhập và xuất ở 4 chiều rộng. 10 nhóm inventory, history, scope, ledger, stockErrors, products, warehouses, users, regression, errors đạt ở cả 4 chiều rộng |
| docker compose config --quiet, git diff --check | PASS | Không sửa Compose. Không stage, commit, push hoặc reset |

## Giới hạn và bước tiếp

- FAIL và BLOCKED không còn ở các phép thử local nêu trên. NOT VERIFIED gồm CI remote, production, máy quét USB vật lý và tải lớn. Barcode dùng bàn phím mô phỏng. Không kiểm tra trực quan mọi tổ hợp màn hình và lỗi HTTP.
- UI lấy từng trang REST tối đa 100 bản ghi rồi lọc và phân trang trên dữ liệu đã tải. Cần đo chi phí khi danh mục và lịch sử lớn. Phiên hết hạn yêu cầu đăng nhập lại, dữ liệu chưa lưu không được lưu bền qua đăng xuất.
- Tuần 4 dự kiến supplier, purchasing, nhận PO và migration tiếp theo. Chưa triển khai. Cần duyệt quyền và điều kiện nhận PO trước khi mở rộng.

## Danh sách tệp

Mốc tuần 2 đã chứa 43 tệp trong commit fcf2182. Giữ nguyên backend/bin/ có sẵn ngoài danh sách dưới đây.

| Git | Tệp |
| --- | --- |
| Sửa | `README.md` |
| Sửa | `backend/build.gradle` |
| Sửa | `backend/src/main/java/com/supplyflow/audit/service/Changes.java` |
| Sửa | `backend/src/main/java/com/supplyflow/config/SecurityConfig.java` |
| Sửa | `backend/src/main/java/com/supplyflow/product/service/Catalog.java` |
| Sửa | `backend/src/test/java/com/supplyflow/PostgresIntegrationTest.java` |
| Sửa | `docs/adr/0003-stock-transactions.md` |
| Sửa | `docs/design/SDD.md` |
| Sửa | `docs/design/api.md` |
| Sửa | `docs/design/database.md` |
| Sửa | `docs/roadmap.md` |
| Sửa | `docs/testing/test-plan.md` |
| Sửa | `frontend/README.md` |
| Sửa | `frontend/src/api/inventory.ts` |
| Sửa | `frontend/src/api/master.ts` |
| Sửa | `frontend/src/api/problem.ts` |
| Sửa | `frontend/src/features/inventory/History.tsx` |
| Sửa | `frontend/src/features/inventory/Inventory.tsx` |
| Sửa | `frontend/src/features/inventory/records.ts` |
| Sửa | `frontend/src/features/stockInput/BarcodeScanner.tsx` |
| Sửa | `frontend/src/features/stockInput/InventoryImportPanel.tsx` |
| Sửa | `frontend/src/features/stockInput/StockInput.tsx` |
| Sửa | `frontend/src/features/stockInput/draft.ts` |
| Sửa | `frontend/src/layouts/AppLayout.tsx` |
| Sửa | `frontend/src/routes/AppRoutes.tsx` |
| Mới | `backend/src/main/java/com/supplyflow/auth/service/ScopedQuery.java` |
| Mới | `backend/src/main/java/com/supplyflow/common/exception/StockConflict.java` |
| Mới | `backend/src/main/java/com/supplyflow/inventory/controller/InventoryController.java` |
| Mới | `backend/src/main/java/com/supplyflow/inventory/service/Inventory.java` |
| Mới | `backend/src/main/java/com/supplyflow/stock/controller/StockController.java` |
| Mới | `backend/src/main/java/com/supplyflow/stock/dto/Stock.java` |
| Mới | `backend/src/main/java/com/supplyflow/stock/service/Documents.java` |
| Mới | `backend/src/main/resources/db/migration/V4__inventory_and_stock.sql` |
| Mới | `backend/src/test/java/com/supplyflow/ChromeStockQa.java` |
| Mới | `backend/src/test/java/com/supplyflow/inventory/service/InventoryTest.java` |
| Mới | `frontend/qa/week3.mjs` |
| Mới | `docs/reports/week3-inventory-report.md` |
