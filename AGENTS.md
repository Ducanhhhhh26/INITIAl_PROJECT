# Hướng dẫn phát triển SupplyFlow

## Kiến trúc và phạm vi

- Duy trì monorepo với Modular Monolith, Package by Feature và base package `com.supplyflow`.
- Module sở hữu entity, repository và transaction nghiệp vụ của nó. Tích hợp module qua hợp đồng service/DTO công khai. Tránh truy cập repository của module khác và phụ thuộc vòng.
- Tạo package `controller`, `service`, `repository`, `entity`, `dto`, `mapper`, `exception` khi có thành phần tương ứng. Đưa cấu hình hệ thống vào `config` và tiện ích dùng chung có phạm vi rõ ràng vào `common`.
- Dùng [SRS](docs/business/SRS.md) làm nguồn đặc tả yêu cầu phần mềm. Xem [mục lục tài liệu](docs/README.md) để tìm BRD, thiết kế, kiểm thử và ADR.
- Tôn trọng phạm vi task. Việc thêm thư viện hoặc thay đổi kiến trúc cần sự đồng ý của maintainer.

## Coding và naming

- Dùng Java 21, Gradle Groovy DSL và Gradle Wrapper. Dùng constructor injection. Giữ controller mỏng, transaction ở service và DTO ở ranh giới HTTP.
- Java dùng package chữ thường, kiểu PascalCase, method và biến camelCase, hằng số UPPER_SNAKE_CASE. Test dùng hậu tố `Test`.
- React dùng component PascalCase, hook có tiền tố `use`, biến camelCase và TypeScript strict. Dùng ESLint và Prettier của repository.
- Đặt API dưới `/api/v1`, dùng danh từ số nhiều, kebab-case cho URL nhiều từ và HTTP status đúng ngữ nghĩa.
- Dùng tên SQL snake_case và Flyway `V<n>__<description>.sql`. Tạo migration mới khi sửa schema đã triển khai.

## Kiểm thử và bảo mật

- Thêm unit test cho quy tắc nghiệp vụ mới và integration test cho luồng persistence cần PostgreSQL. Dùng Testcontainers cho integration test.
- Ưu tiên các phiên bản JUnit, Mockito và Testcontainers do Spring Boot BOM quản lý. Ghi rõ lý do và kiểm thử tương thích khi cần ghi đè.
- Xác thực và kiểm tra quyền phía backend. Kiểm tra đầu vào, giữ CSRF protection phù hợp và áp dụng quyền tối thiểu.
- Lấy thông tin xác thực từ biến môi trường hoặc secret store. Giữ `.env`, token, mật khẩu và dữ liệu thật ngoài Git và log.
- Dùng vai trò PostgreSQL riêng cho runtime và Flyway. Dành quyền tạo đối tượng trong schema nghiệp vụ cho vai trò migration và cấp quyền runtime theo từng đối tượng trong migration. Dành tài khoản quản trị cho khởi tạo và bảo trì.
- Giới hạn thông tin trả về trong lỗi và health. Chỉ mở tài liệu API trong profile dev.

## Git và Definition of Done

- Dùng nhánh chủ đề và pull request. Dùng Conventional Commits, ví dụ `feat(inventory): validate stock adjustments`. Chỉ commit hoặc push khi được yêu cầu.
- Build, test và lint tương ứng phải đạt. Kiểm tra Compose khi thay đổi hạ tầng và migration trên PostgreSQL khi thay đổi schema.
- CI chạy unit test và `integrationTest` cho backend. Trên Windows, kiểm tra dung lượng ổ C, vị trí Gradle/npm cache và Docker Engine trước khi xác minh local. Khi ổ C còn dưới 10 GB, hoãn build và tải dependency lớn.
- Cập nhật tài liệu và ADR liên quan, kiểm tra diff đúng phạm vi và nêu rõ bước xác minh còn bị chặn.

## AI Context Backup Integration

Thư mục bộ nhớ trung tâm là `D:\AI-Context-Backup-v1.0\AI-Context-Backup`. Các đường dẫn dưới đây tính từ thư mục này.

- Khi người dùng yêu cầu “Khởi tạo ngữ cảnh”, thực hiện `prompts/START_SESSION.md`.
- Khi người dùng yêu cầu “Lưu phiên AI”, thực hiện `prompts/END_SESSION.md` và `docs/CONTEXT_UPDATE_WORKFLOW.md`.
- Kiểm tra quyền truy cập trước khi ghi dữ liệu. Không tự commit, push, xóa lịch sử hoặc lưu thông tin xác thực.
- Nếu không thể ghi trực tiếp vào bộ nhớ trung tâm, xuất nhật ký Markdown trong workspace hiện tại và báo đường dẫn cho người dùng.
