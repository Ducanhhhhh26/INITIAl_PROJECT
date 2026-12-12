# API Specification · SupplyFlow

**Trạng thái** Draft.

## Đã xác định

API nghiệp vụ dùng prefix `/api/v1`, danh từ số nhiều, JSON DTO cho request/response và HTTP status theo ngữ nghĩa. Lỗi MVC dùng Problem Details. Security hiện chỉ mở các đường dẫn bên dưới.

| Method | Đường dẫn | Profile |
| --- | --- | --- |
| GET | `/actuator/health` | Tất cả |
| GET | `/swagger-ui.html` | dev |
| GET | `/v3/api-docs` | dev |

Tên đường dẫn dự kiến cho danh mục sản phẩm là `/api/v1/products`. Hợp đồng và nghiệp vụ sẽ được triển khai sau.

## Cần phân tích

Chốt xác thực, phân quyền theo tài nguyên, phân trang, sort/filter, mã lỗi miền nghiệp vụ và idempotency khi ghi phiếu kho.

Đối chiếu [yêu cầu giao diện](../business/SRS.md#9-external-interface-requirements) và [RBAC](../business/SRS.md#11-rbac-permission-matrix). Cơ chế phiên và CSRF chờ OQ-001. Phản hồi khi gửi lại yêu cầu chờ OQ-005.
