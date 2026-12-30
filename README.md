# SupplyFlow

SupplyFlow (Warehouse & Supply Chain Management System) là hệ thống quản lý kho và chuỗi cung ứng cho doanh nghiệp vừa và nhỏ. Dự án hướng tới sinh viên CNTT năm 3 định hướng backend, với mục tiêu hoàn thành MVP trong sáu tuần.

Tuần 2 đã tích hợp xác thực và danh mục REST. Xem [báo cáo kiểm chứng](docs/reports/week2-integration-report.md). Xem [bộ tài liệu dự án](docs/README.md), [SRS](docs/business/SRS.md) và [lộ trình](docs/roadmap.md).

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Backend | Java 21, Spring Boot 4.2.0, Gradle Wrapper 8.14.5 (Groovy DSL), Spring MVC, Data JPA, Security, Validation, Actuator |
| Dữ liệu | PostgreSQL 17, PostgreSQL JDBC, Flyway |
| API và kiểm thử | springdoc-openapi 3.2.1, JUnit Jupiter 6.1.3, Mockito 5.24.0, Testcontainers 2.0.5 |
| Frontend | Node.js 22, React 19, TypeScript 5.9, Vite 8, Tailwind CSS 4, React Router 7, Axios 1, ESLint 10, Prettier 3 |
| Vận hành | Docker Compose v2 trở lên, Nginx, GitHub Actions, Git |

Spring Boot BOM quản lý JUnit, Mockito, Testcontainers và các dependency backend dùng chung. `frontend/package-lock.json` khóa các phiên bản npm.

## Kiến trúc và repository

Backend là Modular Monolith với một tiến trình Spring Boot và một PostgreSQL. Mỗi module sở hữu nghiệp vụ của mình trong package `com.supplyflow`. SPA gọi backend qua proxy Vite khi phát triển và qua Nginx khi dùng Compose.

```text
.github/workflows/   GitHub Actions CI
backend/             Gradle Wrapper, Spring Boot, migration và test
frontend/            Vite, React, cấu hình Nginx và lockfile
docs/                Yêu cầu, kiến trúc, database, API, lộ trình và ADR
infra/postgres/       Script cấp quyền PostgreSQL cho Compose và integration test
compose.yaml         PostgreSQL, backend, frontend
.env.example         Biến môi trường mẫu cho Compose
AGENTS.md            Quy ước phát triển
```

## Chuẩn bị trên Windows

Cài Git, JDK 21, Node.js 22.13 trở lên trong nhánh 22 và Docker Desktop với Linux containers. Dùng PowerShell và kiểm tra:

```powershell
git --version
java -version
javac -version
node -v
npm.cmd -v
docker compose version
docker info --format '{{.ServerVersion}}'
```

Nếu terminal chưa nhận JDK, đặt `JAVA_HOME` trỏ đến thư mục JDK 21 và thêm `%JAVA_HOME%\bin` vào PATH. Gradle Wrapper tải bản Gradle đã khóa khi chạy lần đầu.

Kiểm tra dung lượng ổ đĩa và cache trước khi build. Nếu ổ C còn dưới 10 GB, dừng build và tải dependency lớn. Ví dụ dưới đây đặt cache trên ổ D cho riêng phiên PowerShell hiện tại.

```powershell
Get-PSDrive C,D | Select-Object Name,Free
$env:GRADLE_USER_HOME = 'D:\DevCache\Gradle'
$env:npm_config_cache = 'D:\DevCache\npm'
$env:GRADLE_USER_HOME
npm.cmd config get cache
```

Nếu phiên PowerShell hiện tại chưa nhận `GRADLE_USER_HOME`, kiểm tra giá trị đã lưu bằng `[Environment]::GetEnvironmentVariable('GRADLE_USER_HOME', 'User')`. Gradle dùng giá trị trong phiên hiện tại khi khởi chạy Wrapper.

Tại root, tạo `.env` nếu chưa có. Dùng ba mật khẩu riêng cho tài khoản quản trị PostgreSQL, runtime và Flyway.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Compose nạp `.env` từ root. Giữ mật khẩu quản trị hiện có khi dùng lại volume. Thêm `POSTGRES_RUNTIME_PASSWORD` và `POSTGRES_MIGRATION_PASSWORD` nếu `.env` được tạo trước khi tách vai trò. Frontend chỉ dùng biến `VITE_*` cho giá trị công khai. Có thể sao chép `frontend/.env.example` thành `frontend/.env.local` để chỉnh API base URL và đích proxy.

## Vai trò PostgreSQL

- `POSTGRES_USER` là tài khoản quản trị để khởi tạo và bảo trì PostgreSQL. Hai tên `supplyflow_runtime` và `supplyflow_migrator` dành riêng cho ứng dụng trong toàn bộ PostgreSQL cluster.
- `supplyflow_migrator` chạy Flyway qua kết nối riêng, có quyền tạo đối tượng trong schema `public` và sở hữu bảng lịch sử migration.
- `supplyflow_runtime` dùng cho datasource của ứng dụng và có quyền sử dụng schema. Script thu hồi quyền tạo đối tượng trong schema `public` của `PUBLIC` và runtime trên database SupplyFlow. Khi migration thêm bảng hoặc sequence nghiệp vụ, cấp rõ quyền cần thiết cho runtime trong chính migration đó.

PostgreSQL tự chạy script cấp quyền khi khởi tạo volume mới. Với volume do scaffold cũ tạo, kiểm tra lại `POSTGRES_DB` và `POSTGRES_USER` trỏ đến database SupplyFlow và tài khoản quản trị hiện có. Chạy các lệnh sau từ root một lần trước khi khởi động backend. Lệnh đầu áp dụng cấu hình container PostgreSQL mới cho volume hiện có. Lệnh thứ hai tạo hoặc cập nhật hai vai trò, đồng thời chuyển quyền sở hữu bảng lịch sử Flyway nếu bảng đã tồn tại. Có thể dùng lại lệnh thứ hai khi đổi mật khẩu hai vai trò sau khi cập nhật cấu hình container.

```powershell
docker compose up -d --wait postgres
$postgresAdmin = Read-Host 'Giá trị POSTGRES_USER, mặc định supplyflow'
$supplyflowDb = Read-Host 'Giá trị POSTGRES_DB, mặc định supplyflow'
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U $postgresAdmin -d $supplyflowDb -f /docker-entrypoint-initdb.d/10-provision-roles.sql
```

Nếu database đã có thêm bảng ngoài migration V1 của scaffold, kiểm tra quyền sở hữu của chúng trước khi chạy các migration tiếp theo.

## Chạy local bằng Gradle và Vite

Từ root, khởi động riêng PostgreSQL:

```powershell
docker compose up -d --wait postgres
```

Trong terminal backend, dùng thông tin tương ứng với `.env`:

```powershell
$env:SPRING_PROFILES_ACTIVE = 'dev'
$env:DB_URL = 'jdbc:postgresql://localhost:5432/supplyflow'
$env:DB_USERNAME = 'supplyflow_runtime'
$runtimePassword = Read-Host 'Giá trị POSTGRES_RUNTIME_PASSWORD' -AsSecureString
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', $runtimePassword).Password
$env:SPRING_FLYWAY_URL = $env:DB_URL
$env:SPRING_FLYWAY_USER = 'supplyflow_migrator'
$migrationPassword = Read-Host 'Giá trị POSTGRES_MIGRATION_PASSWORD' -AsSecureString
$env:SPRING_FLYWAY_PASSWORD = [System.Net.NetworkCredential]::new('', $migrationPassword).Password
Set-Location backend
.\gradlew.bat bootRun
```

Nếu đổi cổng hoặc tên database trong `.env`, cập nhật cả `DB_URL` và `SPRING_FLYWAY_URL`.

Trong terminal khác, từ root:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Mở http://localhost:5173. Nếu đổi cổng backend, đặt `SERVER_PORT` cho Spring và `DEV_BACKEND_URL` cho Vite.

## Chạy toàn bộ bằng Docker Compose

```powershell
docker compose config --quiet
docker compose up --build -d --wait
docker compose ps
docker compose down
```

Mở frontend tại http://localhost:3000 và backend tại http://localhost:8080. Các cổng mặc định bind vào loopback và có thể chỉnh trong `.env`. `docker compose down` giữ dữ liệu PostgreSQL trong named volume.

Kiểm tra Actuator qua `Invoke-RestMethod http://localhost:8080/actuator/health`. Nếu Docker CLI trả HTTP 500 từ Linux Engine, kiểm tra `docker version`, `wsl --list --verbose` và nhật ký trong Docker Desktop trước khi chạy Compose hoặc Testcontainers. Giữ lại volume và VHDX khi xử lý sự cố.

## Build và kiểm thử

Trong `backend/`:

```powershell
.\gradlew.bat clean build
.\gradlew.bat test
.\gradlew.bat bootJar
.\gradlew.bat integrationTest
```

`build` chạy unit test. `integrationTest` cần Docker Engine và dùng một PostgreSQL Testcontainer độc lập để kiểm tra Flyway, quyền runtime và Actuator. GitHub Actions chạy cả hai bước. JAR chạy được nằm tại `backend/build/libs/supplyflow.jar`.

Trong `frontend/`:

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd run build
npm.cmd run format:check
```

## Endpoint hiện có

| Method | URL backend | Truy cập |
| --- | --- | --- |
| GET | `/actuator/health` | Mọi profile, chỉ trả trạng thái tổng hợp |
| GET | `/swagger-ui.html` | `dev` |
| GET | `/v3/api-docs` | `dev` |

API-001 đến API-034 dùng /api/v1. POST /sessions công khai. Các thao tác khác cần Bearer JWT. Profile prod tắt Swagger. Xem [hợp đồng](docs/design/api.md).

## Chạy Week 2 trên Windows

Từ thư mục gốc với Docker Desktop đang chạy và `.env` đã cấu hình, dùng hai cửa sổ PowerShell. Cửa sổ thứ nhất chạy PostgreSQL và backend trên loopback. Khối này áp dụng cho cấu hình dev local, không in cấu hình đã nội suy.

```powershell
docker compose config --quiet
if ($LASTEXITCODE) { throw 'Compose config failed' }
docker compose up -d --no-recreate --wait postgres
if ($LASTEXITCODE) { throw 'PostgreSQL unavailable' }
$services = (docker compose config --format json | ConvertFrom-Json).services
$cfg = $services.backend.environment
$port = $services.postgres.ports[0].published
$env:SPRING_PROFILES_ACTIVE = 'dev'
$env:SERVER_ADDRESS = '127.0.0.1'
$env:DB_URL = $cfg.DB_URL.Replace('postgres:5432',"127.0.0.1:$port")
$env:DB_USERNAME = $cfg.DB_USERNAME
$env:DB_PASSWORD = $cfg.DB_PASSWORD
$env:SPRING_FLYWAY_URL = $env:DB_URL
$env:SPRING_FLYWAY_USER = $cfg.SPRING_FLYWAY_USER
$env:SPRING_FLYWAY_PASSWORD = $cfg.SPRING_FLYWAY_PASSWORD
Set-Location backend
.\gradlew.bat bootRun
```

Cửa sổ thứ hai chạy Vite. Dùng Node 22 theo CI. Máy kiểm thử có Node 22 riêng trên ổ D. Giữ nguyên Node toàn hệ thống.

```powershell
$node22 = 'D:\DevCache\sf-node22\node_modules\node-win-x64\bin'
if (Test-Path "$node22\node.exe") { $env:Path = "$node22;$env:Path" }
Set-Location frontend
if (!(Test-Path node_modules)) { npm.cmd ci }
$env:VITE_DATA_MODE = 'rest'
npm.cmd run dev -- --host 127.0.0.1 --strictPort
```

Truy cập http://127.0.0.1:5173/login. Backend mặc định dùng cổng 8080. API client gọi /api/v1 qua proxy. JWT chỉ ở bộ nhớ, tải lại trang cần đăng nhập lại. Dừng Vite trước khi đổi sang `$env:VITE_DATA_MODE = 'preview'` và chạy lại lệnh dev. Dashboard, Inventory, Stock và History dùng dữ liệu mô phỏng trong preview. Trong REST, ADMIN và MANAGER mở Tổng quan để xem API-034. Chọn kho và kỳ theo UTC+7. Tồn và PO hiển thị trạng thái hiện tại. Tồn kho, nhập, xuất và lịch sử dùng PostgreSQL qua API-017–023.

### Seed và thông tin đăng nhập

Trên máy đã tích hợp, database dev cổng 5432 đã có dữ liệu. Tài khoản `admin`, `manager1`, `manager2`, `staff1`, `staff2`, `staff3` dùng chung mật khẩu ngẫu nhiên dành riêng cho dev. Thứ tự kho là Hà Nội, Đà Nẵng, TP.HCM. Hai quản lý được gán lần lượt kho 1+2 và 3. Ba nhân viên được gán kho 1, kho 2+3 và không kho nào. Có 10 sản phẩm, 20 SKU với barcode 00001–00020.

Credential nằm ngoài Git, được mã hóa bằng Windows DPAPI theo tài khoản và máy đã tạo. Để lấy mật khẩu trên chính máy này, chỉ dùng clipboard riêng tư, tắt đồng bộ và lịch sử clipboard trước. Chạy lệnh sau, dán vào trường mật khẩu rồi nhấn Enter trong PowerShell để xóa clipboard.

```powershell
$credential = Import-Clixml "$env:LOCALAPPDATA\SupplyFlow\dev-5432.xml"
try {
    Set-Clipboard -Value $credential.GetNetworkCredential().Password
    Read-Host 'Dán mật khẩu vào SupplyFlow rồi nhấn Enter' | Out-Null
} finally { Set-Clipboard -Value '' }
```

Với **database dev mới**, trước lần chạy backend đầu tiên, cung cấp `SF_BOOTSTRAP_PASSWORD` từ secret store hoặc dùng đoạn sau trong cửa sổ backend. Giữ mật khẩu đã chọn trong trình quản lý mật khẩu. Bật `SF_SEED_SAMPLE` chỉ khi cần dữ liệu mẫu.

```powershell
$bootstrap = Read-Host 'Mật khẩu dev từ 12 ký tự, tối đa 72 byte' -AsSecureString
$env:SF_BOOTSTRAP_PASSWORD = [Net.NetworkCredential]::new('', $bootstrap).Password
$env:SF_SEED_SAMPLE = 'true'
```

Seed chỉ chạy trong dev khi không có prod. Nếu đã có user, seed bỏ qua toàn bộ. Nếu có sản phẩm hoặc kho, seed không thêm bộ mẫu. Không đặt lại mật khẩu bằng cách chạy lại seed. Sau lần đầu, bỏ biến bootstrap khỏi môi trường chạy. Không dùng bộ mẫu cho production.

Dev sinh cặp khóa RSA tạm khi không cung cấp khóa, restart làm JWT cũ mất hiệu lực. Ngoài dev, cung cấp đường dẫn file khóa PKCS#8 và public key X.509 qua `SF_PRIVATE_PEM`, `SF_PUBLIC_PEM`, mount read-only nếu chạy container. Cấu hình `SF_ISSUER`, `SF_AUDIENCE`, `SF_KID` và `SF_TTL_SECONDS` (mặc định 900 giây) theo môi trường. Không đưa khóa hay mật khẩu vào biến VITE_*.

## Tuần 3 · Nhập, xuất và tồn kho

Chạy backend và frontend theo hướng dẫn Week 2. Flyway áp dụng V4 tự động với vai trò migration. Đăng nhập bằng MANAGER hoặc STAFF được cấp kho. ADMIN quản lý danh mục và quyền. Chọn Nhập kho hoặc Xuất kho, chọn kho, thêm SKU thủ công, quét mã vạch hoặc xem trước XLSX/CSV. Dùng mã có thật trong danh mục, định dạng barcode là văn bản để giữ số 0 đầu. Tệp mẫu minh họa cấu trúc, hãy thay mã mẫu bằng mã của môi trường đang dùng.

Chọn **Lưu nháp** rồi mở lại từ **Mở bản nháp**. Chỉ **Ghi sổ** và xác nhận mới thay đổi tồn. Nếu mất phản hồi, đối chiếu phiếu và lịch sử trước khi tạo phiếu khác. Mỗi lần ghi sổ có một audit, mỗi dòng có một movement. Xem [báo cáo tuần 3](docs/reports/week3-inventory-report.md) và [cách chạy QA độc lập](docs/testing/test-plan.md#qa-tuần-3).

## Tuần 4 · Mua hàng

Trong REST, ADMIN thêm nhà cung cấp. MANAGER chọn kho, nhà cung cấp, SKU và số lượng, lưu nháp rồi mở lại để trình. OQ-004 yêu cầu MANAGER khác người lập có quyền cùng kho để duyệt. Mỗi SKU chỉ được xuất hiện một lần trên PO. Các quản lý mẫu ban đầu có phạm vi khác nhau. ADMIN có thể cấp kho chung trong phần người dùng. MANAGER hoặc STAFF của kho kiểm đếm trước khi chọn **Nhận đủ hàng**. Khi nhận thành công, hệ thống trả mã phiếu nhập.

### Mã nghiệp vụ và thông tin kho

Flyway V6 và V7 tự cấp mã cho dữ liệu cũ và mới. Dùng SP-00001, KHO-HN-001, NCC-00001 để tra danh mục. Tìm phiếu bằng PN-YYYYMMDD-001, PX-YYYYMMDD-001 và đơn mua bằng PO-YYYYMMDD-001. UUID vẫn dùng cho liên kết API. SKU và barcode giữ nguyên. Tài khoản dùng username theo SRS.

ADMIN có thể nhập mã khu vực khi tạo kho. Bỏ trống để nhận mã dạng KHO-001. Có thể sửa địa chỉ và xác nhận kho đang hoạt động. Kho cũ chưa có thông tin sẽ hiển thị “Chưa cập nhật” và “Chưa xác nhận”. OQ-007 vẫn mở nên chưa có thao tác ngừng hoạt động. Preview dùng cùng định dạng mã cho danh mục kho, sản phẩm và chứng từ mẫu. Quản lý nhà cung cấp và đơn mua hàng cần chế độ REST.

Flyway V5 đã được kiểm chứng trên PostgreSQL 17 và áp dụng vào dev. Xem [báo cáo mua hàng](docs/reports/week4-purchasing-report.md).

## Tuần 5 · Kiểm chứng MVP

Xem [kết quả tuần 5](docs/reports/week5-report.md) và [hướng dẫn QA](docs/testing/test-plan.md#qa-tuần-5). Luồng thử nhận 100, nhập 50, xuất 30 đối chiếu tồn 120 với lịch sử và audit trên PostgreSQL độc lập.

## Phase 5.1 · Dashboard REST và CI

Xem [báo cáo Phase 5.1](docs/reports/phase5-1-dashboard-report.md). Mở `/dashboard` bằng ADMIN để xem tổng hợp hoặc MANAGER để xem thêm chi tiết trong kho được cấp. STAFF không có quyền. Khi đối chiếu, dùng kỳ UTC+7 cho phiếu POSTED và biểu đồ, dùng số dư hiện tại cho tồn, cảnh báo và trạng thái hiện tại cho PO.

[CI](.github/workflows/ci.yml) chạy trên pull request và push vào `fix/scaffold-verification` hoặc `main`. Backend dùng Java 21, Gradle Wrapper và PostgreSQL Testcontainers. Frontend dùng Node 22, npm ci, test mã vạch, ESLint, Prettier, TypeScript và Vite. Chrome E2E chạy riêng bằng tác vụ `chromeStockQa` với PostgreSQL tạm. Thư mục `backend/bin/` là đầu ra IDE, được loại khỏi Git và Docker build context của backend.

Chưa bật CD. Trước khi kết nối hosting, xem [cấu hình Render và Neon còn thiếu](docs/reports/phase5-1-dashboard-report.md#chuẩn-bị-cicd).
