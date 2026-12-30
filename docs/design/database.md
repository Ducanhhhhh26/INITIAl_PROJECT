# SF-003 · Thiết kế PostgreSQL

**Đề xuất 1.0** theo [SRS mục 10, 14 và 15](../business/SRS.md#10-business-rules). Xem [SDD](SDD.md) cho quyền sở hữu module và [API](api.md) cho DTO. V1–V7 đã áp dụng trên dev sau khi kiểm chứng trên PostgreSQL 17 độc lập.

Giữ 12 bảng dự kiến. Thêm skus để mô hình hóa nhiều mã hàng trên một Product theo DR-002 và auth_sessions để kết thúc đúng phiên theo FR-001. Không cần bảng dashboard, trạng thái, vai trò, idempotency hay bảng nhận hàng riêng. Một PO đã nhận liên kết qua khóa duy nhất trên phiếu nhập.

## 1. ERD

```mermaid
erDiagram
    users ||--o{ auth_sessions : opens
    users ||--o{ user_warehouses : assigned
    warehouses ||--o{ user_warehouses : grants
    products ||--o{ skus : contains
    warehouses ||--o{ inventory_balances : stores
    skus ||--o{ inventory_balances : counted
    suppliers ||--o{ purchase_orders : supplies
    warehouses ||--o{ purchase_orders : receives
    users ||--o{ purchase_orders : creates
    users o|--o{ purchase_orders : approves
    purchase_orders ||--o{ purchase_order_items : orders
    skus ||--o{ purchase_order_items : requested
    purchase_orders o|--o| stock_documents : fulfilled
    warehouses ||--o{ stock_documents : located
    users ||--o{ stock_documents : creates
    users o|--o{ stock_documents : posts
    stock_documents ||--o{ stock_document_items : contains
    skus ||--o{ stock_document_items : identifies
    purchase_order_items o|--o| stock_document_items : received
    stock_document_items ||--o| stock_movements : generates
    users o|--o{ audit_logs : acts
    warehouses o|--o{ audit_logs : scopes
```

Các cạnh biểu diễn FK trực tiếp. Movement lấy kho qua dòng và phiếu, không sao chép kho hay SKU. Số dòng tối thiểu theo trạng thái chờ OQ-009.

## 2. Data dictionary

Mặc định mọi cột là **NOT NULL**, không có DEFAULT nếu cột cuối ghi “—”. NULL cho phép thiếu giá trị và mặc định NULL. PK, UQ và FK lần lượt là khóa chính, duy nhất và ngoại. FK viết tên bảng tham chiếu cột id trừ khi ghi khác, ON DELETE RESTRICT, ON UPDATE RESTRICT. UUID do ứng dụng sinh trước khi lưu, không nhận ID mới từ client. Các cột timestamptz lưu thời điểm tuyệt đối, API dùng UTC. Tên và mã nghiệp vụ dùng text với CHECK btrim khác chuỗi rỗng. version là bigint CHECK ≥ 0, tăng sau mỗi lần ghi nội dung hoặc trạng thái, kể cả chỉ thay đổi dòng. Các số lượng dùng bigint, kiểm tra tràn trước khi cộng. Giới hạn nghiệp vụ chờ OQ-002.

### users

user · FR-002 · Một vai trò hiện hành theo đề xuất OQ-001

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| id | uuid | PK | — |
| username | text | UQ, tên đăng nhập | — |
| password_hash | text | Bản băm một chiều, không rỗng | — |
| role | text | CHECK ADMIN, MANAGER hoặc STAFF | — |
| locked | boolean | Tình trạng khóa | false |
| version | bigint | Kiểm soát ghi đè | 0 |

### auth_sessions

auth · FR-001 · Không lưu JWT thô

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| id | uuid | PK, jti | — |
| user_id | uuid | FK users | — |
| issued_at | timestamptz | Thời điểm phát hành | now() |
| expires_at | timestamptz | CHECK lớn hơn issued_at | — |
| revoked_at | timestamptz | CHECK không trước issued_at | NULL |

### user_warehouses

user · FR-002 · PK ghép (user_id, warehouse_id)

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| user_id | uuid | FK users | — |
| warehouse_id | uuid | FK warehouses | — |

### products

product · FR-003

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| id | uuid | PK | — |
| product_code | text | UNIQUE, NOT NULL, bất biến, dạng SP-00001 | next_product_code() |
| name | text | Tên sản phẩm | — |
| version | bigint | Phiên bản | 0 |

### skus

product · FR-003 · BR-001

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| id | uuid | PK | — |
| product_id | uuid | FK products | — |
| code | text | UQ toàn hệ thống, giá trị chuẩn theo OQ-002 | — |
| unit | text | Đơn vị cơ sở theo OQ-002 | — |
| barcode | text NULL | UNIQUE, giá trị khác NULL phải khác rỗng và bằng btrim(barcode), so sánh phân biệt hoa thường | NULL |
| version | bigint | Phiên bản | 0 |

### warehouses

warehouse · FR-004

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| warehouse_code | text | UNIQUE NOT NULL, bất biến | Trigger cấp KHO-HN-001 |
| region_code | text | Nullable, bất biến sau tạo | NULL |
| address | text | Nullable, không để chuỗi trắng | NULL |
| active | boolean | Nullable, chưa xác nhận | NULL |
| id | uuid | PK | — |
| name | text | Tên kho | — |
| version | bigint | Phiên bản | 0 |

### inventory_balances

inventory · FR-005 · PK ghép (warehouse_id, sku_id)

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| warehouse_id | uuid | FK warehouses | — |
| sku_id | uuid | FK skus | — |
| on_hand | bigint | CHECK ≥ 0 | 0 |
| minimum_stock | bigint | CHECK ≥ 0 nếu có, đề xuất OQ-003 | NULL |

### suppliers

supplier · FR-009

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| supplier_code | text | UNIQUE NOT NULL, bất biến | Trigger cấp NCC-00001 |
| id | uuid | PK | — |
| name | text | Tên nhà cung cấp | — |
| version | bigint | Phiên bản | 0 |

### purchase_orders

purchasing · FR-010, FR-011 · BR-015 đề xuất

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| order_code | text | UNIQUE NOT NULL, bất biến | Trigger cấp PO-20261230-001 |
| id | uuid | PK | — |
| supplier_id | uuid | FK suppliers | — |
| warehouse_id | uuid | FK warehouses | — |
| status | text | CHECK DRAFT, PENDING_APPROVAL, APPROVED hoặc RECEIVED | DRAFT |
| created_by | uuid | FK users | — |
| approved_by | uuid | FK users | NULL |
| version | bigint | Phiên bản | 0 |

### purchase_order_items

purchasing · FR-010, FR-011

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| id | uuid | PK | — |
| purchase_order_id | uuid | FK purchase_orders | — |
| sku_id | uuid | FK skus | — |
| quantity | bigint | CHECK > 0 | — |

### stock_documents

stock · FR-006, FR-007, FR-011

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| document_code | text | UNIQUE NOT NULL, bất biến | Trigger cấp PN-20261230-001/PX-20261230-001 |
| id | uuid | PK | — |
| warehouse_id | uuid | FK warehouses | — |
| direction | text | CHECK IN hoặc OUT | — |
| status | text | CHECK DRAFT hoặc POSTED | DRAFT |
| purchase_order_id | uuid | FK purchase_orders, UQ khi có | NULL |
| created_by | uuid | FK users | — |
| posted_by | uuid | FK users | NULL |
| posted_at | timestamptz | Thời điểm ghi sổ | NULL |
| version | bigint | Phiên bản | 0 |

### stock_document_items

stock · FR-006, FR-007, FR-011

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| id | uuid | PK | — |
| stock_document_id | uuid | FK stock_documents | — |
| sku_id | uuid | FK skus | — |
| quantity | bigint | CHECK > 0 | — |
| purchase_order_item_id | uuid | FK purchase_order_items, UQ khi có | NULL |

### stock_movements

stock · FR-008 · Mỗi dòng nguồn có tối đa một movement

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| id | uuid | PK | — |
| stock_document_item_id | uuid | FK stock_document_items, UQ | — |
| direction | text | CHECK IN hoặc OUT | — |
| quantity | bigint | CHECK > 0 | — |

### audit_logs

audit · FR-012, FR-014 · BR-016 đề xuất

| Cột | Kiểu | Khóa và ràng buộc | Default |
| --- | --- | --- | --- |
| id | uuid | PK | — |
| actor_id | uuid | FK users, NULL chỉ cho hệ thống | NULL |
| warehouse_id | uuid | FK warehouses nếu áp dụng | NULL |
| action | text | Mã hành động không rỗng | — |
| object_type | text | Loại đối tượng không rỗng | — |
| object_id | uuid | ID đối tượng, tham chiếu logic theo loại | — |
| occurred_at | timestamptz | Thời điểm sự kiện | now() |
| result | text | CHECK SUCCESS cho sự kiện thành công trong P0 | — |

## 3. Toàn vẹn và chỉ mục

**Ràng buộc trên cùng bản ghi**

- CHECK trên stock_documents yêu cầu DRAFT có cả posted_at và posted_by NULL, POSTED có cả hai khác NULL. Nếu purchase_order_id có giá trị thì direction phải là IN. Dùng UQ thông thường với NULL phân biệt cho hai FK nguồn PO, cho phép nhiều phiếu trực tiếp.
- CHECK trên purchase_orders yêu cầu approved_by khác NULL đúng khi trạng thái APPROVED hoặc RECEIVED. Không cấm tự duyệt trước quyết định OQ-004.
- BR-003 áp dụng cả DTO và cột số nguyên. Từ chối dữ liệu lẻ ở biên HTTP trước chuyển kiểu. Chưa đặt UQ theo (chứng từ, SKU) khi OQ-009 còn mở. Dùng ID dòng để đối chiếu độc lập.

**Ràng buộc xuyên bảng do service bảo đảm trong transaction**

- BR-004/005/007. Chỉ sửa dòng khi khóa được header DRAFT. Sau commit, DRAFT có 0 movement, POSTED có đúng một movement trên từng dòng, cùng direction với header và cùng quantity với dòng nguồn. Kho, SKU và posted_at của movement lấy từ nguồn bất biến. Cấm cập nhật và xóa movement. UQ chống trùng, service kiểm tra đủ số dòng.
- BR-011. FK RESTRICT bảo vệ lịch sử. Không cấp API xóa hoặc ngừng danh mục trước OQ-007. Quyền xóa dòng DRAFT chỉ dùng sau khi kiểm tra trạng thái header.
- BR-013/014. Khi commit, PO RECEIVED có đúng một phiếu IN POSTED cùng kho, mọi dòng nguồn thuộc PO đó, cùng SKU và số lượng, ghép một đối một. PO khác chưa có phiếu. Phiếu trực tiếp không có tham chiếu PO trên header hay dòng. FK độc lập không chứng minh được các điều kiện này. Purchasing so khớp tập ID, từ chối thiếu, thừa, lặp ID hoặc sai lượng, truyền dữ liệu nguồn đã khóa cho stock. Không cho đặt FK nguồn qua API phiếu trực tiếp.
- BR-012. Đề xuất lưu ngưỡng theo kho–SKU. Khi ngưỡng có giá trị, lowStock bằng on_hand < minimum_stock. Khi chưa đặt, đề xuất trả null. Tồn ban đầu bằng 0 khi ghi lần đầu. Việc hiển thị cặp chưa có bản ghi và quyền cấu hình chờ OQ-003. Không lưu cờ cảnh báo hoặc thay đổi tồn qua API danh mục.

PK và UQ đã có chỉ mục. Bảng sau liệt kê index B-tree bổ sung đề xuất theo truy vấn. Chỉ tạo index P1 khi triển khai. Kiểm tra kế hoạch thực thi với dữ liệu NFR-004 trước khi mở rộng.

| Bảng | Cột theo thứ tự | Mục đích |
| --- | --- | --- |
| auth_sessions | (user_id, expires_at) | Tìm phiên của tài khoản khi khóa |
| user_warehouses | (warehouse_id, user_id) | Kiểm tra tham chiếu kho, chiều ngược PK |
| skus | (product_id, id) | Danh sách SKU theo Product |
| inventory_balances | (sku_id, warehouse_id) | Tra SKU nhiều kho, PK phục vụ truy vấn theo kho |
| stock_documents | (warehouse_id, posted_at DESC, id) WHERE status = POSTED | Lịch sử và tổng hợp theo kỳ |
| stock_documents | (warehouse_id, status, id) | Tìm DRAFT hoặc POSTED trong phạm vi |
| stock_document_items | (stock_document_id, id) và (sku_id, stock_document_id) | Tải dòng phiếu và lọc movement theo SKU |
| purchase_orders | (warehouse_id, status, id) và (supplier_id, id) | Hàng đợi duyệt, nhận và tra theo nhà cung cấp |
| purchase_order_items | (purchase_order_id, id) | Tải đủ dòng khi duyệt và nhận |
| audit_logs | (occurred_at DESC, id), (actor_id, occurred_at), (action, occurred_at) | Lọc lịch sử P1 |

Tra movement bằng UQ stock_document_item_id. Không thêm index tên danh mục khi chưa có truy vấn tương ứng. Lấy số phiếu từ header để tránh đếm nhiều lần theo số dòng.

## 4. Giao dịch và khóa

Theo [ADR 0003](../adr/0003-stock-transactions.md), dùng READ COMMITTED và khóa ghi bi quan PostgreSQL. Một transaction cho mỗi lần sửa DRAFT, trình, duyệt, ghi sổ hoặc nhận. Mọi đường sửa dòng phải khóa cùng header trước. Đọc bản mới nhất dưới khóa trước khi so version và trạng thái, tránh dùng entity cũ từ persistence context.

1. Xác thực và kiểm tra quyền. Với PO, khóa PO trước. Với phiếu trực tiếp, khóa phiếu. Kiểm tra kho thật, trạng thái rồi version. Cạnh tranh cùng chứng từ được tuần tự hóa ở đây. Nhận PO tạo phiếu mới trong giao dịch, không khóa PO từ đường phiếu trực tiếp.
2. Kiểm tra SKU và số lượng, nhóm tổng theo cặp kho–SKU nhưng giữ từng dòng nguồn. Sắp xếp khóa tăng dần theo cùng thứ tự UUID kho rồi SKU của PostgreSQL trên mọi đường ghi.
3. Với từng khóa theo thứ tự, thử thêm balance 0 nếu thiếu bằng INSERT ON CONFLICT DO NOTHING trên PK ghép, sau đó đọc lại bằng SELECT FOR UPDATE trong câu lệnh kế tiếp. Giữ khóa đến hết giao dịch. Dòng mới của lần xuất thiếu cũng rollback.
4. So tổng xuất với tồn dưới khóa. Thiếu bất kỳ SKU nào thì hủy toàn bộ. Tính tồn mới từ số đã khóa, kiểm tra biên số và CHECK không âm. Lưu từng movement, chuyển POSTED và khi nhận PO chuyển RECEIVED. Ghi audit theo OQ-006. Flush để kiểm tra ràng buộc, chỉ coi là thành công sau commit.
5. Lỗi bất kỳ, kể cả flush, hủy mọi thay đổi của lần gọi. Với deadlock hoặc lock timeout đã rollback, trả lỗi tạm thời, thử lại bằng transaction mới sau khi đọc trạng thái. Nếu mất kết nối lúc commit, chưa biết kết quả, đọc lại từ database trước khi thử lại. Không lặp thao tác bên trong transaction đã lỗi.

**Kiểm chứng TN-003.** Dùng hai kết nối độc lập đồng bộ thời điểm bắt đầu. Tồn 10, hai phiếu xuất 7 cho kết quả một POSTED, một DRAFT, tồn 3. Hai lần nhập cùng phiếu hoặc nhận cùng PO chỉ tạo một bộ movement. Hai phiếu nhập khác nhau vào cùng cặp chưa tồn tại phải cộng đủ cả hai. Mô phỏng lỗi khi lưu dòng thứ hai rồi đọc lại bằng transaction mới, so sánh header, dòng, balance, movement, PO và audit thành công với trước khi ghi. Đối chiếu tổng nhập trừ xuất theo SRS mục 14.

## 5. Flyway và quyền

Giữ V1__initialize_schema_history.sql và flyway_schema_history. Dự kiến các phiên bản kế tiếp theo thứ tự phụ thuộc, kiểm tra số còn trống trước khi triển khai.

| Phiên bản dự kiến | Phạm vi |
| --- | --- |
| V2 đã áp dụng | users, warehouses, user_warehouses, auth_sessions |
| V3 đã áp dụng | products, skus, audit_logs và quyền ghi danh mục. Runtime chỉ INSERT audit |
| V4 đã áp dụng | inventory_balances, stock_documents, stock_document_items, stock_movements cho nhập xuất trực tiếp |
| V5 đã áp dụng trên dev | suppliers, purchase_orders, purchase_order_items, bổ sung hai cột FK nguồn PO nullable và UQ, CHECK liên quan trên phiếu và dòng. Dữ liệu trực tiếp cũ giữ NULL |

V7 dùng bảng business_code_counters (prefix text PK, last_number bigint dương). Trigger INSERT tăng bộ đếm bằng UPSERT trong giao dịch theo khu vực kho, toàn bộ NCC hoặc theo loại chứng từ và ngày tạo tại Asia/Ho_Chi_Minh. Số thứ tự có tối thiểu ba chữ số, riêng NCC là năm. Runtime không có quyền sửa bộ đếm. Trigger UPDATE bảo vệ mã và khu vực. Kho khớp tên ba kho mẫu nhận HN, DN hoặc HCM. Kho khác dùng KHO-NNN. Địa chỉ và trạng thái cũ để NULL.

V6 cấp mã cho cả sản phẩm cũ và mới bằng sequence `product_code_seq`. Phần số có ít nhất năm chữ số, có thể có khoảng trống sau rollback. Giữ UUID cho khóa chính và tham chiếu SKU. Mã đã cấp không đổi khi sửa tên.

Dùng `V<n>__<description>.sql` trong thư mục db/migration của backend, không sửa migration đã áp dụng. Flyway chạy bằng supplyflow_migrator, Hibernate ddl-auto validate. Mỗi migration cấp quyền theo đối tượng cho supplyflow_runtime. Chỉ SELECT và INSERT cho movement và audit, thêm UPDATE cho bản ghi có thể sửa. Chỉ cấp DELETE nơi cần thay thế dòng DRAFT hoặc gỡ user_warehouses. Không cấp DDL cho runtime. Tài khoản quản trị chỉ phục vụ khởi tạo và bảo trì.

Trước phát hành, kiểm thử từ database trống và từ phiên bản trước có dữ liệu bằng PostgreSQL Testcontainers, kiểm tra checksum, FK, UQ, rollback và quyền từ chối. Với thay đổi phá vỡ tương thích, tách thêm cột, điền dữ liệu, xác minh rồi mới siết ràng buộc. Sao lưu và thử phục hồi trước thay đổi rủi ro. Nếu migration đã thành công nhưng phát hiện sai, dùng migration sửa tiến, không chỉnh lịch sử.

## FR-015 · Triển khai sau Phase 1.3.1

V3 đã thêm skus.barcode nullable và ràng buộc duy nhất cho giá trị có mã. Dữ liệu cũ để NULL. Service trim trước khi ghi và quy đổi chuỗi rỗng thành NULL. Không ép kiểu số, không sao chép barcode vào movement, không lưu tệp nhập.

### V4 đã kiểm chứng trên PostgreSQL 17

[Migration V4](../../backend/src/main/resources/db/migration/V4__inventory_and_stock.sql) giữ PK ghép trên balance, UQ (stock_document_id, sku_id) trên dòng trực tiếp và UQ stock_document_item_id trên movement. Tồn và ngưỡng nằm trong miền 0 đến 9007199254740991. Số lượng dòng và movement từ 1 đến giới hạn đó. Thời điểm, người ghi, kho và SKU truy xuất qua dòng và header. Version và updated_at nằm trên header và balance. DRAFT thay toàn bộ dòng dưới khóa header.

Runtime chỉ SELECT và INSERT movement, có thể thay dòng DRAFT bằng DELETE và INSERT, chỉ UPDATE các cột chỉ định trên header và balance. Kiểm tra trạng thái và cấm thay đổi POSTED thuộc service. Migrator sở hữu bảng. Chưa có cột nguồn PO. SKU được khóa FOR SHARE trong lúc ghi. Thay đổi mã hoặc đơn vị cần khóa SKU FOR UPDATE và kiểm tra balance đã có giao dịch kể cả khi tồn về 0.

V5 giữ khóa duy nhất trên purchase_order_id của phiếu và purchase_order_item_id của dòng. Hai khóa ngoại cho phép NULL để bảo toàn chứng từ trực tiếp. Mỗi SKU chỉ xuất hiện một lần trên một PO. Runtime không có quyền xóa PO hay nhà cung cấp. Chỉ thay dòng trong DRAFT qua service.

### Phase 5.1 · Dashboard

Không cần migration. Chỉ đếm header POSTED cho KPI phiếu. Biểu đồ và xếp hạng dùng liên kết header → dòng → movement duy nhất. Không UNION số nhận PO vào số nhập. Tồn lấy từ inventory_balances theo đơn vị SKU. Các truy vấn nhóm trong PostgreSQL, không truy vấn riêng từng kho. Dùng chỉ mục hiện có trên kho, thời gian ghi sổ và khóa ngoại dòng. Chưa đo tải lớn.
