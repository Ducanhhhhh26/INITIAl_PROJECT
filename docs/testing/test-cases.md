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

## Phase 1.3.1

Kết quả Chromium với dữ liệu mock. BC kiểm tra FR-015, IM kiểm tra FR-016. Ca logic chạy trong qa/smart.mjs. qa/check-input.mjs chạy cả logic và thao tác UI trong tab cô lập. Kho TP.HCM có SKU-CTN-4030 tồn 1.240 và SKU-ZBR-DS22 tồn 4.

| ID | Thao tác và kết quả mong đợi | Kết quả |
| --- | --- | --- |
| BC-01 | Quét mã hợp lệ → thêm 1 | PASS |
| BC-02 | Quét 10 lần → một dòng 10 | PASS |
| BC-03 | Quét hai mã → hai SKU | PASS |
| BC-04 | Mã lạ hoặc trống → giữ phiếu | PASS |
| BC-05 | Gán mã trùng cho SKU khác → từ chối | PASS |
| BC-06 | SKU ngừng → chặn | PASS |
| BC-07 | Trim và tìm đúng 00017 | PASS |
| BC-08 | Quét sau khi xuất đủ 1.240 → chặn | PASS |
| BC-09 | 200 lần nối tiếp đồng bộ → 200, mô phỏng phím 10 lần trên UI | PASS |
| BC-10 | Nhập tay 4 rồi quét → 5 | PASS |
| BC-11 | Kho ngoài quyền → chặn | PASS |
| BC-12 | POSTED và CANCELLED → chặn | PASS |
| IM-01 | Đọc XLSX mẫu → thêm đúng SKU và số lượng | PASS |
| IM-02 | CSV có dòng trống, dấu phẩy, nháy kép → giữ giá trị và số dòng | PASS |
| IM-03 | CSV UTF-8 BOM → nhận mã 00017 | PASS |
| IM-04 | Tệp hỏng, sai đuôi, CSV lỗi → từ chối | PASS |
| IM-05 | Thiếu quantity → từ chối | PASS |
| IM-06 | SKU lạ hoặc barcode trỏ SKU khác → chặn | PASS |
| IM-07 | 0 hoặc âm → chặn | PASS |
| IM-08 | Số lẻ, NaN, Infinity, số mũ và quá giới hạn → chặn | PASS |
| IM-09 | 10 + 20 + 5 → một dòng 35 | PASS |
| IM-10 | 620 + 620 cùng 1 có sẵn → vượt tồn, báo cả hai dòng | PASS |
| IM-11 | Một dòng sai → không thêm dòng nào | PASS |
| IM-12 | Hủy xem trước → vẫn 11 | PASS |
| IM-13 | Thêm 35 vào dòng 1 → 36 | PASS |
| IM-14 | Nhấn xác nhận hai lần → 11 + 10 = 21 | PASS |
| IM-15 | Nhận 5.000, từ chối 5.001 dòng và tệp vượt 5 MiB | PASS |
| IM-16 | Thay version SKU, giảm tồn hoặc mất quyền → không thêm | PASS |
| IM-17 | Tải cả hai mẫu, đọc lại và đối chiếu dữ liệu | PASS |

Kiểm tra bổ sung đạt với lỗi tra cứu, kho chưa chọn hoặc ngừng hoạt động, XML sharedStrings, dòng 5/9/10, công thức có kết quả cache và barcode Excel kiểu số. Bản nháp cũ sai version bị chặn. Lưu, sửa, mở lại không thay đổi số dư hoặc movement.

| Phần chưa xác minh | Kết quả | Lý do |
| --- | --- | --- |
| Quét thiết bị USB | NOT VERIFIED | Chỉ mô phỏng bàn phím và gọi logic đồng bộ |
| Ghi sổ và thử ghi hai lần | NOT VERIFIED | Chưa có luồng ghi sổ trong repo |
| Build production | NOT VERIFIED | Ổ C dưới giới hạn AGENTS.md |
