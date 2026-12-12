# Test Cases · SupplyFlow

**Trạng thái** Draft. Các mã dưới đây dùng để ghi bằng chứng khi chạy kiểm thử.

## Chức năng

### TC-001

Đăng nhập và đăng xuất · P0 · FR-001. Dùng các kịch bản Given/When/Then tại [US-001](../business/SRS.md#us-001).

### TC-002

Quản lý người dùng và quyền kho · P0 · FR-002. Dùng các kịch bản Given/When/Then tại [US-002](../business/SRS.md#us-002).

### TC-003

Quản lý Product và SKU · P0 · FR-003. Dùng các kịch bản Given/When/Then tại [US-003](../business/SRS.md#us-003).

### TC-004

Quản lý kho · P0 · FR-004. Dùng các kịch bản Given/When/Then tại [US-004](../business/SRS.md#us-004).

### TC-005

Tra cứu tồn và cảnh báo thấp · P0 · FR-005. Dùng các kịch bản Given/When/Then tại [US-005](../business/SRS.md#us-005).

### TC-006

Nhập kho trực tiếp · P0 · FR-006. Dùng các kịch bản Given/When/Then tại [US-006](../business/SRS.md#us-006).

### TC-007

Xuất kho · P0 · FR-007. Dùng các kịch bản Given/When/Then tại [US-007](../business/SRS.md#us-007).

### TC-008

Tra cứu Stock Movement History · P0 · FR-008. Dùng các kịch bản Given/When/Then tại [US-008](../business/SRS.md#us-008).

### TC-009

Quản lý nhà cung cấp · P0 · FR-009. Dùng các kịch bản Given/When/Then tại [US-009](../business/SRS.md#us-009).

### TC-010

Lập và duyệt PO · P0 · FR-010. Dùng các kịch bản Given/When/Then tại [US-010](../business/SRS.md#us-010).

### TC-011

Nhận hàng theo PO · P0 · FR-011. Dùng các kịch bản Given/When/Then tại [US-011](../business/SRS.md#us-011).

### TC-012

Ghi Audit Log · P0 · FR-012. Dùng các kịch bản Given/When/Then tại [US-012](../business/SRS.md#us-012).

### TC-013

Xem Dashboard · P1 · FR-013. Dùng các kịch bản Given/When/Then tại [US-013](../business/SRS.md#us-013).

### TC-014

Tra cứu Audit Log · P1 · FR-014. Dùng các kịch bản Given/When/Then tại [US-014](../business/SRS.md#us-014).

## Phi chức năng

Xem cách xác minh chi tiết tại [mục NFR của SRS](../business/SRS.md#8-non-functional-requirements).

### TN-001

NFR-001. Thử đọc, lọc, tổng hợp và ghi chéo kho.

### TN-002

NFR-002. Kiểm tra băm mật khẩu, dữ liệu nhạy cảm và CSRF theo thiết kế phiên.

### TN-003

NFR-003. Kiểm tra SKU trùng, ghi lặp, rollback và xuất đồng thời trên PostgreSQL.

### TN-004

NFR-004. Đo tải danh sách tồn và lịch sử theo cấu hình, dữ liệu và mục tiêu xác nhận qua OQ-008.

### TN-005

NFR-005. Review ranh giới module và kiểm tra migration khi có thay đổi schema.

### TN-006

NFR-006. Đối chiếu mã tương quan, lỗi ghi sổ, log và health.

### TN-007

NFR-007. Đối chiếu truy vết, kết quả CI và bằng chứng vận hành P0.
