# Database Design · SupplyFlow

**Trạng thái** Draft.

## Đã xác định

- PostgreSQL 17. Flyway chạy khi backend khởi động và ghi nhận migration vào `flyway_schema_history`.
- `V1__initialize_schema_history.sql` dùng để kiểm tra luồng migrate. Bảng nghiệp vụ sẽ được thêm theo từng module.
- Hibernate dùng `ddl-auto: validate`. Mỗi thay đổi schema có migration tăng phiên bản trong `backend/src/main/resources/db/migration/`.
- Cấu hình kết nối bằng `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`. Compose giữ PostgreSQL trong named volume.

## Cần phân tích

Chốt ERD, unique constraint của SKU, khóa tồn kho theo SKU/kho, tính nguyên tử khi ghi biến động, index, audit và chiến lược sao lưu.

Đối chiếu [yêu cầu dữ liệu](../business/SRS.md#15-data-requirements) cho quan hệ chứng từ và phạm vi lưu trữ. Thiết kế khóa, retry và xử lý đồng thời chờ OQ-005. Dùng vai trò PostgreSQL riêng cho runtime và Flyway. Migration cấp quyền runtime theo từng đối tượng nghiệp vụ.
