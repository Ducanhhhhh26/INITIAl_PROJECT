# SF-003 · Hợp đồng REST SupplyFlow

**Bản đề xuất 1.0.** Base URL `/api/v1`. [SRS](../business/SRS.md) mục 7, 9–14 và 18 điều khiển hành vi. Đây là thiết kế đích, chưa phải danh sách API đang chạy. API-001 đến API-033 hỗ trợ P0 đề xuất. API-034 đã được duyệt trong Phase 5.1. API-035 và API-036 chưa mở. FR-012 là hành vi nội bộ.

Tuần 2 đã kiểm tra API-001 đến API-016 trên PostgreSQL. Tuần 3 đã triển khai API-017 đến API-023 cho nhập và xuất trực tiếp. API-024–033 đã có trong bản local tuần 4. API-034 dùng dữ liệu PostgreSQL. API-035–036 vẫn là thiết kế. Xem [báo cáo](../reports/week2-integration-report.md).

## 1. Quy ước áp dụng cho từng endpoint

- Nối base URL với đường dẫn trong bảng. JSON UTF-8, tên thuộc tính camelCase, URL danh từ số nhiều kebab-case. GET và DELETE không có body. Mọi body ghi bắt buộc là object đúng schema, từ chối trường lạ. Không nhận quyền tự khai của actor, trạng thái chứng từ hoặc trường do hệ thống sinh.
- A = ADMIN, M = MANAGER, S = STAFF. Public chỉ cho đăng nhập. H = toàn hệ thống trong đúng thao tác. K = chỉ kho được cấp. T = chỉ đọc danh mục chung. Với H/K hoặc H/T, H dành cho A. Quyền theo đề xuất OQ-001/004. Thiếu quyền thao tác trả 403 ngay cả khi có quyền kho. K không có kho trả danh sách rỗng hoặc tổng hợp rỗng, chỉ định một kho ngoài quyền trả 403. Kiểm tra kho hiện tại của tài nguyên và cả kho đích trên lệnh sửa. Lọc phạm vi trước khi đếm. Không dựa vào dữ liệu từ trình duyệt để cấp quyền.
- Mọi endpoint trừ API-001 yêu cầu `Authorization: Bearer <JWT>`. Phiên hết hiệu lực trả 401. API-002 thu hồi đúng jti. GET không thay đổi dữ liệu. Không lưu đệm phản hồi có thông tin phiên. Xem [ADR 0002](../adr/0002-jwt-sessions.md).
- Path chỉ có `{id}` nếu xuất hiện, là UUID của tài nguyên ngay trước nó. ID trong cột cuối biểu thị 404 khi không tìm thấy. V yêu cầu version hiện tại, sai trả 409 VERSION_CONFLICT. D yêu cầu DRAFT, sai trả 409 INVALID_STATE. P cho phép page và size. Các tên tham số khác trong cột query là bộ lọc tùy chọn. Không có tham số ngầm khác.
- page là số nguyên từ 0 mặc định 0, size từ 1 đến 100 mặc định 20. `Page<X>` gồm items là mảng X, page, size và totalElements trong phạm vi. Sắp xếp ID tăng dần, riêng lịch sử và audit theo thời điểm giảm dần rồi ID tăng dần. Trang vượt cuối trả mảng rỗng. Bộ lọc kết hợp AND. ID dạng UUID, code và action khớp chính xác, direction và status theo enum tài nguyên. from bao gồm, to loại trừ, RFC 3339 UTC, bỏ trống tức không giới hạn phía đó. Khi có cả hai cần from < to. Dashboard áp dụng kỳ cho phiếu POSTED và biến động liên quan.
- Mọi endpoint có thể trả 400 cho cú pháp, kiểu dữ liệu, UUID hoặc query sai, 500 khi lỗi bất ngờ và 503 khi tài nguyên tạm thời không sẵn sàng. API được bảo vệ có 401/403. Body ghi sai Content-Type trả 415, thiếu dữ liệu bắt buộc hoặc vi phạm điều kiện giá trị trả 422. Trạng thái cạnh tranh trả 409. Các mã trong bảng bổ sung cho quy tắc này. 204 không có nội dung. 201 cho tạo tài nguyên hoặc ghi nhận lần chuyển trạng thái, body là kết quả sau commit.
- BR-010 áp dụng mọi thao tác. BR-016 theo OQ-006 áp dụng thay đổi tài khoản, quyền, danh mục, ghi sổ, trình, duyệt và nhận PO. Tra cứu audit tách khỏi ghi audit. Mã FR và BR trong bảng dùng dạng đầy đủ. Mỗi FR liên kết TC cùng số trong [SDD](SDD.md).

## 2. Danh mục endpoint

| API ID | Method | URL tương đối | Mô tả | Vai trò | Kho | Body | Thành công | Yêu cầu | Quy tắc bổ sung | Query | Kiểm tra và lỗi riêng |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| API-001 | POST | `/sessions` | Đăng nhập | Public | — | `Login` | `200 Session` | FR-001 | — | — | Sai thông tin hoặc bị khóa 401 |
| API-002 | DELETE | `/sessions/current` | Đăng xuất đúng phiên | A M S | — | `—` | `204` | FR-001 | — | — | Phiên không hợp lệ 401 |
| API-003 | POST | `/users` | Tạo tài khoản và cấp quyền | A | H | `NewUser` | `201 User` | FR-002 | BR-016 | — | Trùng username 409, kho sai 422 |
| API-004 | GET | `/users` | Liệt kê tài khoản | A | H | `—` | `200 Page<User>` | FR-002 | — | P | — |
| API-005 | GET | `/users/{id}` | Xem tài khoản và kho | A | H | `—` | `200 User` | FR-002 | — | — | ID |
| API-006 | PUT | `/users/{id}` | Thay vai trò, khóa và tập kho | A | H | `Access` | `200 User` | FR-002 | BR-016 | — | ID V, kho sai 422 |
| API-007 | POST | `/products` | Tạo Product | A | H | `Name` | `201 Product` | FR-003 | BR-001, BR-011, BR-016 | — | Tên trống 422 |
| API-008 | GET | `/products` | Tìm Product | A M S | H/T | `—` | `200 Page<Product>` | FR-003 | — | P | — |
| API-009 | PUT | `/products/{id}` | Đổi tên Product | A | H | `Rename` | `200 Product` | FR-003 | BR-001, BR-011, BR-016 | — | ID V |
| API-010 | POST | `/skus` | Thêm SKU vào Product | A | H | `NewSku` | `201 Sku` | FR-003 | BR-001, BR-011, BR-016 | — | Trùng mã 409, Product sai 422 |
| API-011 | GET | `/skus` | Tra cứu SKU | A M S | H/T | `—` | `200 Page<Sku>` | FR-003 | BR-001 | P, productId, code, barcode | — |
| API-012 | PUT | `/skus/{id}` | Cập nhật barcode, mã và đơn vị theo OQ-002 | A | H | `EditSku` | `200 Sku` | FR-003 | BR-001, BR-011, BR-016 | — | ID V, mã trùng hoặc thay đổi bị cấm 409 |
| API-013 | POST | `/warehouses` | Tạo kho | A | H | `NewWarehouse` | `201 Warehouse` | FR-004 | BR-011, BR-016 | — | Tên trống 422 |
| API-014 | GET | `/warehouses` | Liệt kê kho | A M S | H/K | `—` | `200 Page<Warehouse>` | FR-004 | — | P | — |
| API-015 | GET | `/warehouses/{id}` | Xem kho | A M S | H/K | `—` | `200 Warehouse` | FR-004 | — | — | ID |
| API-016 | PUT | `/warehouses/{id}` | Cập nhật kho | A | H | `EditWarehouse` | `200 Warehouse` | FR-004 | BR-011, BR-016 | — | ID V |
| API-017 | GET | `/inventory-balances` | Xem tồn và cảnh báo | M S | K | `—` | `200 Page<Balance>` | FR-005 | BR-002, BR-012 | P, warehouseId, skuId, q, lowStock | — |
| API-018 | POST | `/stock-documents` | Lập phiếu nhập hoặc xuất trực tiếp | M S | K | `NewDoc` | `201 Doc` | FR-006, FR-007 | BR-003, BR-004 | — | Kho hoặc dòng sai 422 |
| API-019 | GET | `/stock-documents` | Tìm phiếu trong kho | M S | K | `—` | `200 Page<Doc>` | FR-006, FR-007 | BR-004, BR-005 | P, warehouseId, direction, status, purchaseOrderId | — |
| API-020 | GET | `/stock-documents/{id}` | Đọc phiếu và dòng nguồn | M S | K | `—` | `200 Doc` | FR-006, FR-007, FR-008 | BR-004, BR-005, BR-007 | — | ID |
| API-021 | PUT | `/stock-documents/{id}` | Thay kho và các dòng DRAFT trực tiếp | M S | K | `EditDoc` | `200 Doc` | FR-006, FR-007 | BR-003, BR-004, BR-005 | — | ID V D, dòng sai 422 |
| API-022 | POST | `/stock-documents/{id}/postings` | Ghi sổ một lần | M S | K | `Version` | `201 Doc` | FR-006, FR-007 | BR-002, BR-003, BR-004, BR-005, BR-006, BR-007, BR-008, BR-009, BR-016 | — | ID V D, thiếu tồn hoặc đã ghi 409 |
| API-023 | GET | `/stock-movements` | Tra cứu lịch sử đã ghi sổ | M S | K | `—` | `200 Page<Movement>` | FR-008 | BR-004, BR-005, BR-007 | P, warehouseId, skuId, direction, from, to | — |
| API-024 | POST | `/suppliers` | Tạo nhà cung cấp | A | H | `Name` | `201 Supplier` | FR-009 | BR-011, BR-016 | — | Tên trống 422 |
| API-025 | GET | `/suppliers` | Chọn nhà cung cấp | A M | H/T | `—` | `200 Page<Supplier>` | FR-009 | — | P | — |
| API-026 | PUT | `/suppliers/{id}` | Cập nhật tên nhà cung cấp | A | H | `Rename` | `200 Supplier` | FR-009 | BR-011, BR-016 | — | ID V |
| API-027 | POST | `/purchase-orders` | Lập PO DRAFT | M | K | `NewPo` | `201 Po` | FR-010 | BR-003, BR-015 | — | Kho, supplier hoặc dòng sai 422 |
| API-028 | GET | `/purchase-orders` | Tìm PO, STAFF chỉ thấy APPROVED | M S | K | `—` | `200 Page<PoView>` | FR-010, FR-011 | BR-013, BR-015 | P, warehouseId, status, supplierId | STAFF lọc ngoài quyền 403 |
| API-029 | GET | `/purchase-orders/{id}` | Xem PO theo quyền | M S | K | `—` | `200 PoView` | FR-010, FR-011 | BR-013, BR-015 | — | ID, STAFF ngoài APPROVED 403 |
| API-030 | PUT | `/purchase-orders/{id}` | Thay nội dung PO DRAFT | M | K | `EditPo` | `200 Po` | FR-010 | BR-003, BR-015 | — | ID V D, dòng hoặc supplier sai 422 |
| API-031 | POST | `/purchase-orders/{id}/submissions` | Trình DRAFT sang PENDING_APPROVAL | M | K | `Version` | `201 Po` | FR-010 | BR-003, BR-015, BR-016 | — | ID V D |
| API-032 | POST | `/purchase-orders/{id}/approvals` | Duyệt PENDING_APPROVAL sang APPROVED | M | K | `Version` | `201 Po` | FR-010 | BR-015, BR-016 | — | ID V, sai trạng thái 409, tự duyệt theo OQ-004 |
| API-033 | POST | `/purchase-orders/{id}/receipts` | Nhận đủ PO APPROVED một lần | M S | K | `Receipt` | `201 Received` | FR-011 | BR-003, BR-005, BR-006, BR-007, BR-008, BR-013, BR-014, BR-015, BR-016 | — | ID V, chưa duyệt hoặc đã nhận 409, sai dòng 422 |
| API-034 | GET | `/dashboards` | Tổng hợp P1 theo kho | A M | H/K | `—` | `200 Dashboard` | FR-013 | BR-012 | warehouseId, from, to | — |
| API-035 | GET | `/audit-logs` | Lọc audit P1 | A | H | `—` | `200 Page<Audit>` | FR-014 | BR-016 | P, from, to, actorId, action | — |
| API-036 | GET | `/audit-logs/{id}` | Đọc sự kiện P1 | A | H | `—` | `200 Audit` | FR-014 | BR-016 | — | ID |

## 3. Schema và điều kiện kiểm tra

Các trường liệt kê đều bắt buộc, dấu ? cho phép null. id và mọi trường kết thúc Id là UUID, các mốc thời gian là chuỗi UTC. version, số lượng và các tổng là số nguyên JSON trong miền biểu diễn chính xác của JavaScript, tối đa 9007199254740991 theo đề xuất kỹ thuật OQ-002. Không ép số lẻ thành số nguyên. Chuỗi tên, mã, đơn vị và username không trắng. Mật khẩu không rỗng, không tự cắt khoảng trắng, không trả về. ID tham chiếu phải tồn tại và hợp lệ. Mọi mảng dòng dùng cùng chính sách OQ-009. Ký hiệu + ghép trường cùng cấp.

### Request

| Tên | Trường và validation |
| --- | --- |
| Login | username, password dạng chuỗi. Sai tên, sai mật khẩu và tài khoản bị khóa dùng cùng phản hồi. |
| NewUser | username duy nhất, password, role thuộc ADMIN/MANAGER/STAFF, warehouseIds là mảng UUID không trùng. Tài khoản tạo mới chưa khóa. |
| Access | role, locked kiểu boolean, warehouseIds như NewUser, version. Thay cả tập quyền trong một transaction. |
| NewWarehouse | name bắt buộc. regionCode tùy chọn gồm 2–8 chữ hoặc số ASCII, bắt đầu bằng chữ, chuẩn hóa chữ hoa. Để trống khi chưa biết khu vực. address tùy chọn. active chỉ nhận true hoặc null theo OQ-007. |
| EditWarehouse | name, version. Bỏ qua address để giữ nguyên, gửi null hoặc chuỗi trắng để xóa địa chỉ. active=true xác nhận hoạt động, bỏ qua hoặc null giữ trạng thái hiện tại. Không nhận mã kho hay khu vực. |
| Name / Rename | Name gồm name. Rename gồm name và version. |
| NewSku / EditSku | NewSku gồm productId, code, unit, barcode?. EditSku gồm code, unit, version, barcode?. Không chuyển Product. Chuẩn hóa và giới hạn sửa sau khi có giao dịch chờ OQ-002. Đề xuất giữ nguyên mã và đơn vị đã dùng để bảo toàn lịch sử. |
| Version | version nguyên không âm. |
| Line | skuId, quantity nguyên dương. |
| NewDoc | warehouseId, direction thuộc IN/OUT, items là mảng Line. Không nhận PO ID. |
| EditDoc | warehouseId, items như NewDoc và version. Hướng phiếu giữ nguyên. |
| NewPo / EditPo | NewPo gồm warehouseId, supplierId, items là mảng Line. EditPo thêm version. |
| Receipt | version, items là mảng {purchaseOrderItemId, quantity}. Mỗi ID dòng đã duyệt xuất hiện đúng một lần, quantity đúng bằng lượng đã duyệt. Kho, SKU và supplier do server lấy từ PO. |

PO phải có dòng và từ chối trùng skuId với 422. DRAFT trực tiếp cho phép rỗng, gộp dòng cùng SKU và chỉ ghi sổ khi có dòng. Sửa DRAFT thay toàn bộ dòng, đọc lại ID dòng từ kết quả. API-032 kiểm tra danh tính người lập theo OQ-004, tự duyệt và duyệt ngoài kho đều trả 403. Không mở API từ chối, hủy, xóa, sửa POSTED, điều chỉnh tồn hay cấu hình ngưỡng khi chưa có quyết định tương ứng. HTTP method không khai báo trên URL có sẵn trả 405 sau khi qua bảo vệ. Kiểm tra BR-011 thêm bằng FK và lịch sử còn nguyên.

### Response

| Tên | Trường |
| --- | --- |
| Session | accessToken chuỗi JWT, tokenType là Bearer, expiresAt, userId, role, warehouseIds. UI chỉ dùng quyền này để hiển thị. |
| User | id, username, role, locked, warehouseIds, version |
| Product | id (UUID), productCode (chỉ đọc), name, version. API-008 nhận thêm `productCode` để tìm chính xác, bỏ khoảng trắng hai đầu và không phân biệt hoa thường. API-007 và API-009 trả mã do hệ thống cấp. |
| Warehouse | id, name, version, warehouseCode, regionCode?, address?, active? (null khi chưa xác nhận) |
| Supplier | id, name, version, supplierCode |
| Sku | id, productId, code, unit, barcode (string hoặc null), version |
| Balance | warehouseId, skuId, onHand ≥ 0, minimumStock? ≥ 0, lowStock? boolean theo BR-012 và OQ-003 |
| Item | id + Line |
| Doc | id, documentCode, orderCode?, warehouseId, direction, status DRAFT/POSTED, version, postedAt?, purchaseOrderId?, items là mảng Item |
| Movement | id, documentCode, orderCode?, postedByUsername, warehouseId, skuId, stockDocumentId, stockDocumentItemId, direction, quantity, postedAt, postedBy (UUID). Mở nguồn qua API-020. |
| Po | id, orderCode, warehouseId, supplierId, status DRAFT/PENDING_APPROVAL/APPROVED/RECEIVED, version, items là mảng Item |
| PoView | MANAGER nhận Po. STAFF chỉ nhận id, orderCode, warehouseId, status, version và items của PO APPROVED, không lọc supplierId. |
| Received | orderCode, documentCode, purchaseOrderId, status RECEIVED, version của PO, stockDocumentId của phiếu nhập đã POSTED |
| Dashboard | warehouses là mảng {warehouseId, lowStockSkuCount, postedDocumentCount}. Đếm riêng từng kho, mỗi phiếu một lần. Xem phần API-034 bên dưới. |
| Audit | id, actorId?, action, objectType, objectId, occurredAt, warehouseId?, result |

### Cạnh tranh và lỗi

Đề xuất OQ-005 dùng ID chứng từ và trạng thái dưới khóa. API-022 hoặc API-033 gửi lại sau thành công trả 409 ALREADY_POSTED hoặc ALREADY_RECEIVED sau khi kiểm quyền kho, không áp dụng lần hai. Ưu tiên kiểm tra trạng thái kết thúc trước version. Kiểm tra lại phiếu bằng API-020 hoặc tìm theo purchaseOrderId tại API-019 trong kho được phép, kể cả khi STAFF không còn xem được PO đã nhận. Thao tác mới sau khi mất phản hồi tạo DRAFT cần đối chiếu danh sách trước. Chưa bảo đảm chống tạo hai DRAFT khác ID.

Lỗi dùng `application/problem+json` theo [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html) với type, title, status, detail, instance, code, correlationId và errors tùy chọn gồm field và code. X-Correlation-ID tương ứng với log. Không trả dữ liệu kho ngoài quyền, dữ liệu nhạy cảm, SQL hoặc stack trace.

| HTTP | Mã ví dụ | Xử lý |
| --- | --- | --- |
| 400, 415, 422 | INVALID_REQUEST, UNSUPPORTED_MEDIA_TYPE, VALIDATION_FAILED, RECEIPT_MISMATCH | Sửa cú pháp, kiểu hoặc dữ liệu dòng |
| 401, 403, 404, 405 | UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, METHOD_NOT_ALLOWED | Xác thực lại khi 401. Không tiết lộ nội dung tài nguyên ngoài quyền |
| 409 | DUPLICATE_SKU, DUPLICATE_USERNAME, VERSION_CONFLICT, INVALID_STATE, INSUFFICIENT_STOCK, ALREADY_POSTED, ALREADY_RECEIVED | Đọc lại trạng thái, không gửi lại mù quáng |
| 500, 503 | INTERNAL_ERROR, TEMPORARILY_UNAVAILABLE | Tra mã tương quan. Sau timeout đọc lại trạng thái trước khi thử lại |

## 4. Ví dụ JSON

Các giá trị giả lập minh họa hợp đồng. Mỗi cặp là request body rồi response body.

### API-001 · Đăng nhập · 200

```json
{
  "username": "staff-demo",
  "password": "<mật khẩu thử>"
}
```

```json
{
  "accessToken": "<JWT>",
  "tokenType": "Bearer",
  "expiresAt": "2026-12-12T09:30:00Z",
  "userId": "00000000-0000-4000-8000-000000000006",
  "role": "STAFF",
  "warehouseIds": [
    "00000000-0000-4000-8000-000000000001"
  ]
}
```

### API-018 · Lập phiếu nhập · 201

```json
{
  "warehouseId": "00000000-0000-4000-8000-000000000001",
  "direction": "IN",
  "items": [
    {
      "skuId": "00000000-0000-4000-8000-000000000002",
      "quantity": 3
    }
  ]
}
```

```json
{
  "id": "00000000-0000-4000-8000-000000000003",
  "documentCode": "PN-20261212-001",
  "orderCode": null,
  "warehouseId": "00000000-0000-4000-8000-000000000001",
  "direction": "IN",
  "items": [
    {
      "id": "00000000-0000-4000-8000-000000000004",
      "skuId": "00000000-0000-4000-8000-000000000002",
      "quantity": 3
    }
  ],
  "status": "DRAFT",
  "version": 0,
  "postedAt": null,
  "purchaseOrderId": null
}
```

### API-022 · Ghi sổ phiếu nhập trên · 201

```json
{
  "version": 0
}
```

```json
{
  "id": "00000000-0000-4000-8000-000000000003",
  "documentCode": "PN-20261212-001",
  "orderCode": null,
  "warehouseId": "00000000-0000-4000-8000-000000000001",
  "direction": "IN",
  "items": [
    {
      "id": "00000000-0000-4000-8000-000000000004",
      "skuId": "00000000-0000-4000-8000-000000000002",
      "quantity": 3
    }
  ],
  "status": "POSTED",
  "version": 1,
  "postedAt": "2026-12-12T09:05:00Z",
  "purchaseOrderId": null
}
```

### API-022 · Phiếu OUT yêu cầu 7 khi tồn 3 · 409

```json
{
  "version": 0
}
```

```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "Không đủ tồn để ghi sổ phiếu.",
  "instance": "/api/v1/stock-documents/00000000-0000-4000-8000-000000000008/postings",
  "code": "INSUFFICIENT_STOCK",
  "correlationId": "00000000-0000-4000-8000-000000000009"
}
```

### API-027 · Lập PO · 201

```json
{
  "warehouseId": "00000000-0000-4000-8000-000000000001",
  "supplierId": "00000000-0000-4000-8000-000000000005",
  "items": [
    {
      "skuId": "00000000-0000-4000-8000-000000000002",
      "quantity": 3
    }
  ]
}
```

```json
{
  "id": "00000000-0000-4000-8000-000000000010",
  "orderCode": "PO-20261212-001",
  "warehouseId": "00000000-0000-4000-8000-000000000001",
  "supplierId": "00000000-0000-4000-8000-000000000005",
  "items": [
    {
      "id": "00000000-0000-4000-8000-000000000011",
      "skuId": "00000000-0000-4000-8000-000000000002",
      "quantity": 3
    }
  ],
  "status": "DRAFT",
  "version": 0
}
```

### API-033 · Sau khi trình và duyệt PO trên · 201

```json
{
  "version": 2,
  "items": [
    {
      "purchaseOrderItemId": "00000000-0000-4000-8000-000000000011",
      "quantity": 3
    }
  ]
}
```

```json
{
  "purchaseOrderId": "00000000-0000-4000-8000-000000000010",
  "orderCode": "PO-20261212-001",
  "documentCode": "PN-20261212-002",
  "status": "RECEIVED",
  "version": 3,
  "stockDocumentId": "00000000-0000-4000-8000-000000000012"
}
```

## 5. Ngoài base URL

GET `/actuator/health` chỉ trả trạng thái tổng hợp. GET `/swagger-ui.html` và GET `/v3/api-docs` chỉ mở trong dev. Đây là giao diện kỹ thuật của scaffold, không thuộc API nghiệp vụ.

## Mở rộng FR-015/016 · Hợp đồng dự kiến

API-010/012 nhận barcode dạng chuỗi hoặc null. Trim hai đầu, rỗng hay null để bỏ, thiếu trường khi sửa thì giữ nguyên. Trùng barcode khác null trả 409, sai kiểu trả 422. ADMIN có thể sửa riêng barcode của SKU đã giao dịch khi giữ nguyên code, unit. API-011 hỗ trợ GET /api/v1/skus?barcode=00017 so sánh chính xác, giữ số 0 và phân biệt hoa thường. Không khớp trả trang rỗng.

Tệp ở lại trình duyệt. API-018/021 nhận items đã gộp theo skuId và quantity như trước. Không có API upload hay tự ghi sổ. Backend tuần 3 xử lý các dòng này như nhập liệu thủ công.

### Hành vi V4 · API-017–023

- MANAGER và STAFF phải có quyền trên kho nguồn và kho đích. ADMIN nhận 403. ID kho không có trong phạm vi trả 403 kể cả khi không tồn tại để tránh tiết lộ danh sách kho. SKU không tồn tại trả 422.
- API-017 chỉ trả cặp đã có balance, thứ tự warehouseId rồi skuId. q tìm chuỗi con theo mã SKU, barcode hoặc tên sản phẩm, không phân biệt hoa thường. lowStock=true/false chỉ chọn cặp có ngưỡng. Chưa đặt ngưỡng trả null cho cả minimumStock và lowStock.
- API-018/021 chỉ nhận dòng trực tiếp. Theo luồng FR-015/016, cộng các dòng trùng SKU và kiểm tra giới hạn 9007199254740991 cả trước và sau gộp. Giữ hành vi preview cho phép DRAFT rỗng. API-022 từ chối phiếu rỗng hoặc tràn tồn với 422. PO áp dụng chính sách riêng ở V5.
- API-021 thay trọn danh sách, không nhận direction. Phiếu đã ghi trả 409 INVALID_STATE. API-022 kiểm tra trạng thái trước version, trả 409 ALREADY_POSTED, VERSION_CONFLICT hoặc INSUFFICIENT_STOCK tùy tình huống. Sau khi ghi, API-012 giữ mã và đơn vị SKU, cho sửa barcode. API-019 lọc purchaseOrderId luôn rỗng trong V4.
- API-023 trả người ghi sổ và thời điểm từ header. Lọc direction IN hoặc OUT, thời gian UTC trong khoảng [from, to). Chỉ GET. API-020 là nguồn đối chiếu từng dòng.

### Tuần 4 · Nhà cung cấp và PO

API-024–033 theo bảng trên. Bản thử nghiệm yêu cầu ít nhất một dòng và mỗi SKU xuất hiện một lần trên PO. Nhận hàng dùng đúng ID dòng PO cuối cùng sau khi lưu DRAFT. Sai tập dòng hoặc số lượng trả 422. Đơn chưa duyệt trả 409 INVALID_STATE. Nhận lại trả 409 ALREADY_RECEIVED. API-019 hỗ trợ lọc purchaseOrderId trên các kho được cấp, kể cả sau khi STAFF không còn quyền đọc PO.

OQ-004 đã chốt. Giới hạn duyệt cho MANAGER khác người lập, có quyền tại kho nhận. Tự duyệt trả 403. Chưa có API hủy hoặc từ chối.

### API-034 · Dashboard REST

GET /api/v1/dashboards nhận warehouseId tùy chọn cùng from (bao gồm) và to (loại trừ) là thời điểm UTC. Bỏ một đầu để truy vấn không giới hạn phía đó. from >= to hoặc tham số sai kiểu trả 400. Ngày biểu đồ theo UTC+7. Kho không tồn tại không có số liệu, MANAGER chọn kho ngoài quyền nhận 403. STAFF nhận 403, thiếu phiên nhận 401.

| Trường | Nội dung |
| --- | --- |
| warehouses, warehouseCount | Mỗi kho có warehouseId, name, lowStockSkuCount, postedDocumentCount, inbound và outbound. Kho không có phiếu vẫn xuất hiện. |
| counts | productCount, skuCount, lowStockSkuCount, outOfStockSkuCount. ADMIN xem toàn hệ thống có tổng danh mục. Trong phạm vi kho, đếm ID khác nhau có balance. Một SKU có thể hết tại một kho và còn hàng tại kho khác. |
| inventory | Tổng tồn hiện tại theo từng unit, quantity là chuỗi số nguyên để bảo toàn tổng lớn. |
| purchaseOrders | Số đơn hiện tại theo DRAFT, PENDING_APPROVAL, APPROVED, RECEIVED. |
| trend | Mỗi ngày phát sinh và đơn vị có day, unit, inbound, outbound. Tổng số lượng là chuỗi nguyên. |
| topProducts | Tối đa 5 sản phẩm xếp theo số dòng movement, gồm productId, product, movementCount. Không cộng số lượng khác đơn vị. |
| alerts | MANAGER xem tối đa 10 cặp kho–SKU hết hàng hoặc dưới ngưỡng, ưu tiên hết hàng. min null nếu chưa cấu hình. |
| recent | MANAGER xem 5 movement mới nhất trong kỳ, kèm chứng từ (documentCode), kho (warehouseCode), sản phẩm, SKU, đơn vị, hướng, số lượng và thời gian. |

ADMIN nhận hai mảng chi tiết rỗng. Khoảng thời gian chỉ giới hạn phiếu đã ghi sổ, xu hướng, xếp hạng và giao dịch gần đây. Tồn, cảnh báo, danh mục và trạng thái PO luôn là hiện tại.
