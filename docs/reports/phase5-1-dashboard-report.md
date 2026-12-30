# Phase 5.1 · Dashboard REST & Analytics

29/12/2026 · Nhánh feat/dashboard-analytics từ 7973677 · Kiểm chứng local

## Phạm vi và kết quả

FR-013 và GET /api/v1/dashboards (API-034) dùng dữ liệu PostgreSQL, không thêm bảng, migration hay dependency. Giữ đường dẫn /dashboard, Sidebar, Header, AppLayout và preview. Xem [hợp đồng và các trường trả về](../design/api.md#api-034--dashboard-rest).

| Nội dung | Kết quả | Bằng chứng |
| --- | --- | --- |
| Phân quyền và kho | PASS | 401 khi thiếu phiên, 403 cho STAFF và khi MANAGER chỉ định kho ngoài quyền. MANAGER không có kho nhận tổng hợp rỗng. ADMIN chỉ nhận tổng hợp, recent và alerts rỗng |
| Sản phẩm, SKU và kho | PASS | Test PostgreSQL kiểm tra hai sản phẩm, hai SKU tại kho được cấp. Kho khác có dữ liệu riêng bị loại trước khi đếm |
| Đơn vị và cảnh báo | PASS | Tách kg và ea. Với 120 đơn vị và ngưỡng 121 tại kho QA, đếm một SKU dưới ngưỡng. Không gán ngưỡng cho cặp chưa cấu hình |
| Kỳ và chứng từ | PASS | DRAFT không có tác động. Kiểm tra thời điểm bắt đầu được tính, kết thúc bị loại và khoảng ngược trả 400. Phiếu nhiều dòng đếm một lần |
| Giao dịch và PO | PASS | Một đơn RECEIVED sinh một phiếu IN. Tổng cộng 2 phiếu IN, 1 OUT và 3 movement. Top sản phẩm có 3 lượt |
| Chrome REST | PASS | Chọn kho, đổi kỳ rỗng, kiểm tra tồn hiện tại, giả lập 503 rồi thử lại. Kiểm tra ADMIN, MANAGER, STAFF trước và sau restart |
| Responsive | PASS | Chrome kiểm tra trang không tràn ngang ở 1440, 768, 390 và 320 px. Bảng và biểu đồ có thể cuộn bên trong |
| CI remote, production, hiệu năng tải lớn | NOT VERIFIED | Chưa chạy trong phạm vi local |

## Cách tính và đối chiếu

- ADMIN ở tất cả kho thấy tổng danh mục kể cả SKU chưa giao dịch. Khi giới hạn theo kho, dùng sản phẩm và SKU có balance trong phạm vi. Đếm riêng từng SKU khác nhau trong mỗi nhóm cảnh báo. Hết tại một kho là đủ để được tính hết hàng. Cùng SKU có thể vừa hết vừa dưới ngưỡng.
- Tồn và trạng thái đơn mua là ảnh chụp hiện tại. Khoảng [from, to) áp dụng cho phiếu POSTED, top 5 sản phẩm theo số movement, xu hướng và 5 giao dịch gần nhất. Biểu đồ dùng ngày UTC+7 và tách chính xác tên đơn vị. Kỳ dài trên 92 ngày chỉ vẽ ngày phát sinh. Cảnh báo hiển thị tối đa 10 cặp, ưu tiên hết hàng.
- DashboardService dùng transaction chỉ đọc REPEATABLE READ. Ba service thống kê dùng số truy vấn cố định, tối đa 9 truy vấn tổng hợp hoặc lấy danh sách giới hạn cho MANAGER. Không lặp truy vấn theo kho. Tải lại khi mở lại Dashboard sau thao tác, đổi bộ lọc hoặc nhấn làm mới.
- ChromeStockQa kiểm tra trực tiếp kho Hà Nội, SKU SF-00001-S trên PostgreSQL riêng. Nhận PO 100, nhập 50, xuất 30. Tồn và tổng có dấu đều 120, đúng 3 phiếu, 3 dòng lịch sử, 1 liên kết PO. API trả 120 cho đơn vị Cái và 1 PO đã nhận. Dữ liệu giữ nguyên sau restart. Ngưỡng chỉ được đặt trong fixture QA.

## Kiểm thử và giới hạn

- Gradle Wrapper, Java 21, PostgreSQL 17 Testcontainers. `clean build test integrationTest` đạt 7 unit, 14 integration, 0 lỗi và 0 bỏ qua. XML ở `backend/build/test-results`. Không dùng database dev.
- AC-013-01–03 đạt. Tại A có 2 SKU dưới ngưỡng, B có 3, MANAGER chỉ được cấp A thấy 2. Một phiếu nhiều dòng và một bản nháp cho kết quả 1 phiếu POSTED. Xuất hết một SKU cho kết quả 1 SKU hết hàng. Thu hồi quyền kho cho kết quả rỗng và 403 khi chọn kho riêng.
- `chromeStockQa` chạy tuần 2, 3, 4 và Dashboard trên cùng database QA. Lượt đầu sau restart đếm 0 dòng khi trang lịch sử đổi kho. Đã chờ URL cập nhật bộ lọc và đếm đúng SKU. Kiểm tra 7 nhãn cột SVG, tổng nhập 150 và xuất 30 riêng từng chiều so với SQL trên stock_movements.
- Node 22.24.0, build, tsc --noEmit, ESLint, Prettier đạt. Code 39 đạt 2/2, 10 nhóm hồi quy preview đạt ở 1440 px, Smart Stock Input đạt 30 ca và QA nhập xuất preview ở 4 chiều rộng.
- Không còn FAIL hoặc BLOCKED ở các phép thử local trong phạm vi trên. Chưa đo p95, chưa kiểm tra trực quan từng điểm ảnh. Thời gian và cách xếp hạng là quy ước triển khai đã nêu để nghiệm thu. Phase 5.2 chưa triển khai.

## Chuẩn bị CI/CD

| Thành phần | Kết quả | Cấu hình cần hoàn tất trước khi deploy |
| --- | --- | --- |
| GitHub Actions | PASS local | YAML đã được phân tích. Hai job backend và frontend chạy cho PR mọi nhánh và push vào `fix/scaffold-verification` hoặc `main`. Chưa chạy workflow mới trên GitHub. Chọn nhánh tích hợp và kiểm tra cả hai job trên commit sau merge trước khi bật [After CI Checks Pass](https://render.com/docs/deploys). |
| Render Static Site | NOT VERIFIED trên cloud | Root `frontend`, Node 22, `npm ci && npm run build`, publish `dist`. Cấu hình [rewrite SPA](https://render.com/docs/redirects-rewrites) về `/index.html`. Nếu dùng API khác origin, đặt `VITE_API_BASE_URL` trỏ tới HTTPS của backend kèm `/api/v1` khi build và bổ sung CORS cho đúng origin, Authorization và preflight. Hiện proxy Vite và DNS Compose không phục vụ Static Site. |
| Render Web Service | NOT VERIFIED trên cloud | Dùng Dockerfile với context `backend`, profile `prod`, khớp `SERVER_PORT` với [cổng dịch vụ](https://render.com/docs/web-services), health `/actuator/health`. Cấp `SF_PRIVATE_PEM` và `SF_PUBLIC_PEM` qua secret store, cấu hình issuer và audience. Cần phương án tạo ADMIN đầu tiên vì DevSeed chỉ chạy dev. Thử giới hạn RAM và thời gian khởi động với timeout HTTP client 10 giây. |
| Neon PostgreSQL | NOT VERIFIED trên cloud | Tạo database riêng và hai role `supplyflow_runtime`, `supplyflow_migrator` với quyền schema tương ứng. Script khởi tạo trong Compose không tự chạy trên Neon. Đặt JDBC TLS cho `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` và kết nối [trực tiếp](https://neon.com/docs/connect/connection-pooling) cho `SPRING_FLYWAY_URL`, `SPRING_FLYWAY_USER`, `SPRING_FLYWAY_PASSWORD`. Cần thử V1–V5 và quyền runtime trên database thử riêng. |

Chưa liên kết hosting, bật CD hay đổi nhánh mặc định trong đợt này. Không đưa khóa hoặc mật khẩu vào biến VITE.

## Tệp thay đổi

- `.github/workflows/ci.yml`
- `.gitignore`
- `backend/.dockerignore`
- `README.md`
- `backend/src/main/java/com/supplyflow/common/AnalyticsScope.java`
- `backend/src/main/java/com/supplyflow/config/SecurityConfig.java`
- `backend/src/main/java/com/supplyflow/dashboard/controller/DashboardController.java`
- `backend/src/main/java/com/supplyflow/dashboard/service/DashboardService.java`
- `backend/src/main/java/com/supplyflow/inventory/service/InventoryMetrics.java`
- `backend/src/main/java/com/supplyflow/purchasing/service/OrderMetrics.java`
- `backend/src/main/java/com/supplyflow/stock/service/StockMetrics.java`
- `backend/src/test/java/com/supplyflow/ChromeStockQa.java`
- `backend/src/test/java/com/supplyflow/PostgresIntegrationTest.java`
- `backend/src/test/java/com/supplyflow/dashboard/AnalyticsScopeTest.java`
- `docs/business/SRS.md`
- `docs/design/SDD.md`
- `docs/design/api.md`
- `docs/design/database.md`
- `docs/reports/phase5-1-dashboard-report.md`
- `docs/roadmap.md`
- `docs/testing/test-plan.md`
- `frontend/README.md`
- `frontend/qa/dashboard.mjs`
- `frontend/qa/week4.mjs`
- `frontend/src/api/services.ts`
- `frontend/src/features/dashboard/Dashboard.tsx`
- `frontend/src/features/dashboard/RestDashboard.tsx`
- `frontend/src/features/dashboard/StockPanels.tsx`
- `frontend/src/features/dashboard/TrendChart.tsx`
- `frontend/src/routes/AppRoutes.tsx`
