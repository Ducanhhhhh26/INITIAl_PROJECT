# Báo cáo tích hợp SupplyFlow tuần 2

Ngày 28/12/2026 · Repository D:\SupplyFlow · Nhánh feat/week2-backend-integration · Nền 90c9be7

## 1. Kết quả

Đã tích hợp SF-006 đến SF-010 vào repository chính. Phạm vi kiểm chứng là môi trường local, PostgreSQL 17 và Chrome. Luồng đăng nhập, tạo sản phẩm, SKU, kho và nhân viên đã chạy qua REST. Sau khi khởi động lại backend QA, Chrome đăng nhập lại và tìm được barcode đã tạo. Xem [hướng dẫn chạy và seed](../../README.md#chạy-week-2-trên-windows).

| Task | Implementation | Test | Verification | Evidence |
| --- | --- | --- | --- | --- |
| SF-006 | PASS | PASS | PASS | TokensTest, logoutOnlyRevokesOneSession, rolesScopesRevocationValidationAndAudit, Chrome login 200 và logout 204 |
| SF-007 | PASS | PASS | PASS | ScopeTest, GlobalExceptionHandlerTest, thay đổi quyền trên phiên đang hoạt động, khóa/mở khóa và từ chối phiên cũ, Chrome STAFF ghi Product nhận 403 |
| SF-008 | PASS | PASS | PASS | adminCatalogPersistsAndRejectsStaleVersions, kiểm tra bộ lọc và cập nhật SKU, barcode trùng 409, Chrome giữ dữ liệu form |
| SF-009 | PASS | PASS | PASS | Kiểm tra 0/1/2 kho, scope trước count và phân trang, đọc chéo kho 403, cập nhật version cũ 409 |
| SF-010 | PASS | PASS | PASS | qa/week2.mjs chạy Chrome với Vite và JAR thật, tạo dữ liệu, đăng xuất và đọc lại sau restart |
| Preview Phase 1.3.1 | PASS | PASS | PASS | check-input.mjs, smart.mjs, barcode.test.mjs và 10 nhóm QA |
| CI remote, triển khai production, máy quét USB vật lý | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED | Ngoài kiểm chứng local |

## 2. Phân loại source

Đối chiếu với C:\Users\OS\Downloads\SupplyFlow-Week2\SupplyFlow-Week2. Không sao chép cả repository. Trong danh mục cuối báo cáo, cột Git thể hiện file mới hoặc đã sửa, cột tích hợp mô tả cách xử lý.

- KEEP EXISTING áp dụng cho file trùng nội dung và file nền không liệt kê ở cuối, gồm Wrapper, application.yml, các profile dev/test/prod, V1, provisioning SQL, CI, frontend main.tsx, client.ts, services.ts, catalog.ts, inventory.ts, CSS, template, parser, barcode và màn hình kho.
- SKIP áp dụng cho Live.tsx, entry point thay thế của bản tham khảo, START-WEEK2.cmd, Start-Week2.ps1, README-WEEK2.md, .gitignore và .env.example riêng của bản đó. Không thay .env, không can thiệp backend/bin/ có từ trước.
- MERGE giữ AppLayout, Sidebar, Header và AppRoutes. Chuyển dịch vụ danh mục sau khi xác thực. Vite mặc định REST, preview chỉ bật rõ ràng trong dev. Không chuyển về mock khi REST lỗi.
- REFACTOR tổ chức controller/service theo feature, đổi validation, kiểm tra phiên và quyền, thêm seed theo vai trò, tách phụ thuộc audit khỏi kiểu Actor của user. Dùng Spring JDBC qua JdbcTemplate trong service và DTO trả về tại HTTP. Dữ liệu ghi dùng Input kiểm tra kiểu, trường cho phép và ràng buộc nghiệp vụ.
- ADD NEW bổ sung migration, kiểm thử và tài liệu. Hợp đồng HTTP vẫn theo API-001 đến API-016.

## 3. PostgreSQL và Flyway

Image postgres:17-alpine cũ có entrypoint 0 byte. Lần đầu Testcontainers báo exec format error. Đã tải lại image chính thức, kiểm tra postgres 17.12 rồi chạy lại trên Testcontainers độc lập. Sau khi đạt mới khởi động postgres dev với volume cũ, kiểm tra schema public chưa có bảng, kiểm tra đăng nhập hai role và quyền CREATE trước khi chạy Flyway. Không sửa V1, không reset database.

| Kiểm tra | Kết quả | Bằng chứng |
| --- | --- | --- |
| Flyway | PASS | flyway_schema_history trên dev có version 1, 2, 3 đều success. QA restart ở version 3, không chạy lại migration |
| V2 identity | PASS | users, auth_sessions, warehouses, user_warehouses |
| V3 catalog | PASS | products, skus, audit_logs |
| Toàn vẹn schema | PASS | PostgreSQL dev có 7 PK, 6 FK, 3 unique, 15 check, 14 index gồm index PK/UQ. user_warehouses dùng PK ghép hai UUID |
| Vai trò | PASS | Runtime không CREATE public và không đọc flyway_schema_history trong test. Migrator có CREATE. Audit chỉ cấp INSERT cho runtime |
| Seed dev | PASS | 6 user, 3 kho, 10 sản phẩm và 20 SKU có barcode bắt đầu bằng 0. Seed bỏ qua khi đã có tài khoản |
| Persistence QA | PASS | Sau 3 lượt QA riêng và restart có 9 user, 6 kho, 13 sản phẩm, 23 SKU, 12 audit và 0 phiên chưa thu hồi |

PostgreSQL dev chạy ở 127.0.0.1:5432 trên supplyflow_postgres-data. QA dùng project Compose sfweek2qa, cổng 5419 và volume riêng sfweek2qa_postgres-data. Đã dừng QA, giữ nguyên volume. Dừng các tiến trình Java, Chrome QA và Vite tạm. Thông tin đăng nhập dev lưu mã hóa theo Windows user ngoài Git, xem README. Không dùng dữ liệu QA trong dev.

## 4. REST API đã chạy

Tiền tố /api/v1. Mọi thao tác trừ đăng nhập đều yêu cầu Bearer JWT.

| ID | Method và path | Bằng chứng |
| --- | --- | --- |
| 001–002 | POST /sessions, DELETE /sessions/current | MockMvc và Chrome |
| 003–006 | POST /users, GET /users, GET /users/{id}, PUT /users/{id} | MockMvc với PostgreSQL, Chrome tạo và liệt kê |
| 007–009 | POST /products, GET /products, PUT /products/{id} | MockMvc và Chrome |
| 010–012 | POST /skus, GET /skus, PUT /skus/{id} | MockMvc và Chrome |
| 013–016 | POST /warehouses, GET /warehouses, GET /warehouses/{id}, PUT /warehouses/{id} | MockMvc và Chrome |

Tìm theo tên trong UI qua các trang danh mục. GET /skus lọc productId, code, barcode. Mã SKU được trim và viết hoa theo giả định OQ-002. Barcode giữ dạng chuỗi. Không mở API xóa. Version chống cập nhật cũ. Audit cùng transaction với ghi danh mục. Test dùng actor thiếu FK để ép audit lỗi và kiểm tra sản phẩm được rollback.

## 5. Quyết định kỹ thuật

- Spring Security Resource Server, JOSE và BCrypt cost 12. RS256, JWT loại at+jwt, kiểm tra kid, issuer, audience, sub, jti, iat, exp. Mặc định 900 giây. DB chỉ lưu định danh phiên và mốc thời gian. Mỗi request đọc lại trạng thái, vai trò và kho. Logout theo phiên. Khóa user thu hồi mọi phiên trong transaction.
- Chỉ bỏ kiểm tra CSRF cho API stateless dùng Bearer header, tắt form/basic và không dùng cookie xác thực. Proxy cùng origin, không mở CORS wildcard. Khi đổi cơ chế xác thực cần rà lại CSRF.
- 400 cho cú pháp, kiểu và query sai, 401 cho phiên không hợp lệ, 403 cho thiếu quyền, 404 cho tài nguyên không tồn tại, 409 cho trùng hoặc version cũ, 422 cho thiếu giá trị hoặc lỗi nghiệp vụ. Lỗi persistence bất ngờ trả 500 với nội dung an toàn. Chưa ép lỗi 500 qua Chrome.
- JWT chỉ trong RAM. Tải lại trang yêu cầu đăng nhập lại. REST mở trang sản phẩm trước. Dashboard và các màn hình kho giữ route, thông báo chưa có API. Dùng preview để thao tác với các màn hình mô phỏng.
- Seed chạy một lần trên dev có cấu hình bootstrap. Các account mẫu dùng chung mật khẩu ngẫu nhiên chỉ cho máy dev. Không seed production. Dev không cấu hình khóa dùng cặp khóa mới sau restart.

## 6. Kiểm chứng có thể lặp lại

| Kiểm tra | Kết quả | Chi tiết |
| --- | --- | --- |
| gradlew.bat clean build integrationTest | PASS | Java 21.0.6, Gradle 8.14.5, Boot 4.2.0. 3 unit và 5 integration, 0 lỗi, 0 bỏ qua. XML tại backend/build/test-results/{test,integrationTest} |
| gradlew.bat test --rerun-tasks | PASS | Chạy lại riêng unit test |
| docker compose config --quiet | PASS | PostgreSQL dev healthy. Chưa build toàn bộ image backend và frontend Compose |
| npm run build, lint, format:check | PASS | Node 22.24.0 cài riêng trong D:\DevCache\sf-node22, giữ Node 24 hệ thống |
| tsc --noEmit, node --experimental-strip-types --test qa/barcode.test.mjs | PASS | TypeScript strict và 2 test Code 39 |
| Chrome REST | PASS | Lượt 8253 kiểm tra trùng barcode, giữ form, STAFF thấy một kho và POST sản phẩm bị từ chối. Sau restart chạy lại với SF_RECHECK, đọc được barcode |
| Chrome preview | PASS | 30 ca smart, nhập và xuất ở 1440/768/390/320, sửa, xóa dòng, lưu, mở lại nháp. Products, users, warehouses, inventory, history, regression, scope, stockErrors, errors, ledger ở 1440 |

Để chạy Chrome REST, dùng PostgreSQL QA tách biệt, backend dev đã seed tại 127.0.0.1:8189, Vite 5173 đang trống, Node 22, Chrome và playwright-core có sẵn qua module resolution hoặc NODE_PATH. Chạy từ frontend. Đặt CHROME trỏ chrome.exe, DEV_BACKEND_URL=http://127.0.0.1:8189, SF_QA_PASSWORD từ secret store của QA, SF_QA_ID là dãy số mới. Chạy node qa/week2.mjs. Khởi động lại backend QA cùng database và chạy lại với cùng ID và SF_RECHECK=1. Runner tự mở và đóng Vite. Chỉ chạy với dữ liệu kiểm thử vì thao tác tạo bản ghi thật. Không thêm playwright-core vào package.json.

## 7. Giới hạn và tuần 3

Không còn blocker local cho SF-011. Chưa có bằng chứng CI remote, production, thiết bị USB, hoặc E2E Chrome cho mọi tổ hợp sửa quyền và lỗi 500. Playwright cần runtime ngoài repository. JDK báo API deprecated khi biên dịch. Tìm kiếm theo tên hiện tải nhiều trang, cần đo tải trước khi mở rộng. Các quyết định nghiệp vụ OQ vẫn cần chủ sở hữu xác nhận.

Tiếp theo chốt OQ-002/003/005/006/009 và quyền ghi sổ. Dự kiến V4 cho balances, documents, items và movements. Kiểm thử DRAFT không đổi tồn, ghi sổ đúng một lần, rollback, truy cập chéo kho, xuất đồng thời và khóa mã/đơn vị SKU đã có lịch sử. Chưa triển khai Inventory Backend.

## 8. Danh sách file thay đổi

| File | Git | Tích hợp |
| --- | --- | --- |
| `README.md` | Sửa | MERGE |
| `backend/build.gradle` | Sửa | MERGE |
| `backend/src/main/java/com/supplyflow/common/exception/GlobalExceptionHandler.java` | Sửa | REFACTOR |
| `backend/src/main/java/com/supplyflow/config/SecurityConfig.java` | Sửa | REFACTOR |
| `backend/src/test/java/com/supplyflow/PostgresIntegrationTest.java` | Sửa | REFACTOR |
| `backend/src/test/java/com/supplyflow/common/exception/GlobalExceptionHandlerTest.java` | Sửa | REFACTOR |
| `compose.yaml` | Sửa | MERGE |
| `docs/design/api.md` | Sửa | MERGE |
| `docs/design/database.md` | Sửa | MERGE |
| `docs/roadmap.md` | Sửa | MERGE |
| `frontend/README.md` | Sửa | MERGE |
| `frontend/src/api/master.ts` | Sửa | REFACTOR |
| `frontend/src/api/problem.ts` | Sửa | MERGE |
| `frontend/src/features/auth/LoginPage.tsx` | Sửa | MERGE |
| `frontend/src/features/products/Products.tsx` | Sửa | MERGE |
| `frontend/src/features/users/Users.tsx` | Sửa | MERGE |
| `frontend/src/features/warehouses/Warehouses.tsx` | Sửa | MERGE |
| `frontend/src/layouts/AppLayout.tsx` | Sửa | MERGE |
| `frontend/src/layouts/Header.tsx` | Sửa | MERGE |
| `frontend/src/layouts/Sidebar.tsx` | Sửa | MERGE |
| `frontend/src/mocks/store.ts` | Sửa | MERGE |
| `frontend/src/routes/AppRoutes.tsx` | Sửa | REFACTOR |
| `backend/src/main/java/com/supplyflow/audit/service/Changes.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/auth/controller/SessionController.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/auth/controller/UserController.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/auth/service/AccessService.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/auth/service/SessionService.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/auth/service/Tokens.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/auth/service/WarehouseScope.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/common/Input.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/config/DevSeed.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/product/controller/CatalogController.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/product/service/Catalog.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/user/service/Accounts.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/user/service/Directory.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/warehouse/controller/WarehouseController.java` | Mới | REFACTOR |
| `backend/src/main/java/com/supplyflow/warehouse/service/WarehouseQuery.java` | Mới | REFACTOR |
| `backend/src/main/resources/db/migration/V2__identity.sql` | Mới | ADD NEW |
| `backend/src/main/resources/db/migration/V3__catalog.sql` | Mới | ADD NEW |
| `backend/src/test/java/com/supplyflow/auth/ScopeTest.java` | Mới | ADD NEW |
| `backend/src/test/java/com/supplyflow/auth/TokensTest.java` | Mới | ADD NEW |
| `frontend/qa/week2.mjs` | Mới | ADD NEW |
| `docs/reports/week2-integration-report.md` | Mới | ADD NEW |
