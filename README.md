# SupplyFlow

SupplyFlow (Warehouse & Supply Chain Management System) là hệ thống quản lý kho và chuỗi cung ứng cho doanh nghiệp vừa và nhỏ. Dự án hướng tới sinh viên CNTT năm 3 định hướng backend, với mục tiêu hoàn thành MVP trong sáu tuần.

Giai đoạn khởi tạo cung cấp nền tảng build, bảo mật, migration, routing và CI. Xem [bộ tài liệu dự án](docs/README.md), [SRS](docs/business/SRS.md) và [lộ trình](docs/roadmap.md).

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

API nghiệp vụ sẽ dùng prefix `/api/v1`. Hiện tại security từ chối các yêu cầu ngoài danh sách trên. Profile `prod` tắt tài liệu API. Xem [quy ước API](docs/design/api.md).
