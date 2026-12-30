# Test Plan · SupplyFlow

**Trạng thái** Draft.

Phạm vi theo [SRS](../business/SRS.md#19-mvp-acceptance-criteria). Ưu tiên P0 theo đề xuất tại OQ-008. Bổ sung kiểm thử P1 khi các chức năng tương ứng được triển khai.

| Mức | Phương pháp | Bằng chứng dự kiến |
| --- | --- | --- |
| Unit | Kiểm tra quy tắc nghiệp vụ, biên số lượng, ngưỡng và chuyển trạng thái. | Kết quả kiểm thử theo BR và US. |
| Integration | Testcontainers PostgreSQL để kiểm tra Flyway, quyền runtime, ràng buộc dữ liệu, transaction, ghi lặp và xuất đồng thời. | Đối chiếu tồn, movement và chứng từ trước và sau. |
| API và demo | Xác thực, phân quyền, truy cập chéo kho, các luồng P0 và giao diện P1 nếu triển khai. | Phản hồi API và kết quả theo Given/When/Then. |
| Phi chức năng | Xác minh theo từng NFR, gồm tải tham chiếu sau khi chốt OQ-008. | Báo cáo CI, môi trường, dữ liệu và kết quả đo hoặc review. |

Dùng dữ liệu giả lập với ít nhất hai kho và tài khoản thuộc ba vai trò. Chuẩn bị dữ liệu cho thiếu tồn, lỗi dòng thứ hai và hai yêu cầu xuất dùng cùng cặp kho–SKU.

Trước nghiệm thu, xác nhận các OQ liên quan, kiểm tra kết quả build, lint và integration test trong CI, rồi ghi kết quả và lỗi còn mở theo mã ca trong [Test Cases](test-cases.md).

## Phase 1.3.1 · Frontend mock

Dùng Chromium, Vite dev và tab mới cho từng bộ. Chạy qa/check-input.mjs theo frontend/README.md, sau đó qa/index.html cho cả 10 nhóm ở 1440, 768, 390 và 320 px. Đối chiếu dòng, số lượng, kho, quyền, trạng thái, tồn và movement trước/sau. Không dùng mật khẩu hay dữ liệu thật. Kiểm tra riêng USB bằng máy quét có hậu tố Enter và tem đã ánh xạ. Kết quả mô phỏng không xác nhận phần cứng. Ghi sổ và transaction cần nghiệm thu riêng với luồng ghi sổ.

## QA tuần 3

Dùng Java 21, Gradle Wrapper, Docker Engine, Node 22, Chrome và playwright-core có sẵn. Với Windows, kiểm tra dung lượng ổ C và cache trước khi chạy. Chạy từ thư mục gốc. Không cần seed hay khởi động PostgreSQL dev. Backend QA cần cổng 8189. Vite QA tự chọn cổng trống từ 5189, độc lập với frontend dev.

```powershell
$env:Path = 'D:\DevCache\sf-node22\node_modules\node-win-x64\bin;' + $env:Path
$env:NODE_PATH = 'D:\DevCache\sfqa\node_modules'
$env:CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
Set-Location backend
.\gradlew.bat clean build test integrationTest
.\gradlew.bat chromeStockQa
Set-Location ../frontend
npm.cmd run build
node node_modules/typescript/bin/tsc --noEmit
npm.cmd run lint
npm.cmd run format:check
node --experimental-strip-types --test qa/barcode.test.mjs
```

chromeStockQa dùng PostgreSQL Testcontainers riêng, mật khẩu ngẫu nhiên trong tiến trình, chạy JAR và Vite thật. week2.mjs tạo kho, SKU, nhân viên. week3.mjs kiểm tra nhập, xuất, phạm vi kho và tra cứu nguồn. PostgresIntegrationTest kiểm tra audit và rollback. Runner khởi động lại JAR trên cùng PostgreSQL rồi chạy lại các kịch bản ở chế độ SF_RECHECK. Không chạy trực tiếp với dev. Với preview, mở Vite bằng VITE_DATA_MODE=preview, chạy node qa/check-input.mjs rồi các nhóm tại qa/index.html theo frontend/README.md.

## QA tuần 4

chromeStockQa chạy thêm qa/week4.mjs trên cùng Testcontainers. Kịch bản cấp kho chung cho hai MANAGER trong QA, tạo supplier và PO, duyệt, nhận bằng STAFF rồi xác minh tồn sau restart. PostgresIntegrationTest.purchaseReceiptIsAtomicAndUnique kiểm tra rollback, tranh chấp và phân quyền. OrderInputTest kiểm tra số lẻ và ID dòng lặp.

## QA tuần 5

Dùng cùng lệnh chromeStockQa ở trên. Trong PostgreSQL độc lập, kiểm tra kho Hà Nội, barcode 00001. Nhận đủ PO 100, nhập trực tiếp 50, xuất 30. Trước và sau restart, tồn phải là 120, tổng có dấu là 120, có đúng 3 phiếu POSTED và 3 movement. Chỉ một phiếu liên kết PO. Kiểm tra 3 sự kiện STOCK_POSTED cùng actor và kho với chứng từ, 1 PO_RECEIVED. Không cộng thêm 100 từ header PO. Kiểm tra OQ-004 và OQ-009 qua purchaseReceiptIsAtomicAndUnique.

## Phase 5.1 · Dashboard

Chạy gradlew.bat clean build test integrationTest và gradlew.bat chromeStockQa với môi trường Chrome ở mục QA tuần 3. AnalyticsScopeTest và dashboardScopesDatesUnitsAndDetails kiểm tra 401/403, quyền kho, thu hồi quyền, khoảng nửa mở, DRAFT, hai đơn vị, cảnh báo và phiếu nhiều dòng. Runner đặt ngưỡng 121 cho SKU QA tại Hà Nội trong Testcontainers sau khi hoàn thành luồng nhận 100, nhập 50 và xuất 30. dashboard.mjs đối chiếu KPI, PO, cảnh báo, trạng thái rỗng, lỗi 503, thử lại và 4 chiều rộng trước và sau restart. verifyLedger đối chiếu số liệu SQL độc lập. Không đặt ngưỡng trên dev.

## Mã nghiệp vụ và dữ liệu kho

- Chạy BusinessCodeMigrationTest trên PostgreSQL 17 tạm trước khi nâng cấp dev. Kiểm tra phiếu POSTED từ V6, ranh giới ngày UTC+7, mã bất biến, trạng thái và địa chỉ NULL, 12 lần tạo PX đồng thời.
- Đối chiếu dữ liệu các bảng cũ trước và sau V7, loại các cột mới khỏi phép so sánh. Kiểm tra quyền ADMIN, xung đột version và mã khu vực trong PostgresIntegrationTest.
- Chạy chromeStockQa cho REST và trang QA warehouses, history, scope trong Preview. Kiểm tra tìm mã kho, xác nhận trạng thái, sửa địa chỉ, mã PN/PX trong lịch sử và phạm vi kho sau đăng nhập lại.
