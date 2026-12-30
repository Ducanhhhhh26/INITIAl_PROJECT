# SF-003 · Thiết kế phần mềm SupplyFlow

**Bản 1.0 · Thiết kế đề xuất.** [BRD](../business/BRD.md) xác định mục tiêu. [SRS](../business/SRS.md) là nguồn yêu cầu. Ưu tiên, RBAC và BR-015/016 còn chờ xác nhận. Thiết kế mô tả đích triển khai. Scaffold hiện chưa có API nghiệp vụ hay xác thực JWT.

## 1. Bối cảnh hệ thống

```mermaid
flowchart LR
    A[ADMIN] -->|Tài khoản và danh mục| S[SupplyFlow]
    M[MANAGER] -->|Kho và mua hàng| S
    F[STAFF] -->|Phiếu và nhận hàng| S
    S -->|Kết quả theo quyền| U[Người dùng đã xác thực]
```

Ba vai trò là người sử dụng nội bộ. Nhà cung cấp là dữ liệu danh mục. Không tích hợp dịch vụ bên ngoài trong MVP. Phạm vi theo SRS mục 3, quyền chi tiết theo mục 11.

## 2. Container và triển khai

```mermaid
flowchart LR
    B[Trình duyệt] -->|HTTPS| N[Nginx]
    N -->|Tệp tĩnh| R[React TypeScript SPA]
    N -->|Proxy /api/v1| J[Spring Boot JVM Java 21]
    J -->|JPA qua JDBC| P[(PostgreSQL 17)]
    J -->|Flyway khi khởi động| P
    P --> V[Volume dữ liệu]
```

SPA chạy trên trình duyệt. Nginx phục vụ bản build và chuyển tiếp API cùng origin. Sơ đồ biểu diễn đích có TLS tại điểm vào. Compose local dùng HTTP loopback 3000 cho frontend, 8080 cho backend. Dev dùng Vite 5173 với proxy. Không công khai PostgreSQL hoặc cổng backend trực tiếp trong môi trường triển khai. GitHub Actions kiểm tra backend, integration test PostgreSQL và frontend trước phát hành. Không cần thêm dịch vụ cho hàng đợi hoặc cache.

## 3. Thành phần và hướng phụ thuộc

```mermaid
flowchart TD
    HTTP[Controller qua Spring Security] --> auth
    auth --> user
    user --> warehouse
    HTTP --> stock
    HTTP --> purchasing
    HTTP --> catalog[Controller danh mục]
    catalog --> product
    catalog --> warehouse
    catalog --> supplier
    purchasing --> supplier
    purchasing --> product
    purchasing --> warehouse
    purchasing --> stock
    stock --> product
    stock --> warehouse
    stock --> inventory
    HTTP --> inventory
    HTTP --> dashboard
    dashboard --> stock
    dashboard --> inventory
    dashboard --> purchasing
    HTTP --> user
    HTTP --> audit
    writers[Service ghi dữ liệu] --> audit
```

Theo [ADR 0001](../adr/0001-modular-monolith.md), một ứng dụng và một database. Mỗi mũi tên nghiệp vụ gọi hợp đồng service công khai. Nút service ghi dữ liệu đại diện cho user, product, warehouse, supplier, stock và purchasing. Audit nhận dữ liệu actor đã xác thực, không gọi ngược module nguồn. Nút HTTP chỉ biểu diễn các controller của từng feature.

| Module | Trách nhiệm và hợp đồng công khai | Giới hạn |
| --- | --- | --- |
| auth | Xác thực, ký và kiểm JWT, mở và thu hồi phiên, điều phối API-006 khi khóa tài khoản | Gọi user cập nhật quyền trong cùng giao dịch theo ADR 0002 |
| user | Quản lý tài khoản, phân vai, kho được cấp, cung cấp AccessContext | Kiểm tra kho qua warehouse |
| product | Quản lý Product và SKU, xác minh danh sách SKU | Không sửa tồn |
| warehouse | Quản lý và xác minh kho | Không truy vấn quyền từ user |
| inventory | Đọc tồn theo phạm vi, tính cảnh báo, khóa và áp dụng chênh lệch | Chỉ stock gọi thao tác điều chỉnh trong giao dịch ghi sổ |
| stock | Lập phiếu, ghi sổ, tạo movement, trả chứng từ nguồn và số phiếu | Nhận lệnh nhập từ PO qua service nội bộ, không gọi purchasing |
| supplier | Quản lý và xác minh nhà cung cấp | Không sở hữu PO |
| purchasing | Lập, trình, duyệt PO, điều phối nhận đủ | Truyền dòng đã duyệt sang stock, nhận ID phiếu |
| audit | Ghi sự kiện nội bộ, cung cấp truy vấn P1 | Không có API ghi trực tiếp |
| dashboard | Tổng hợp API-034 từ truy vấn thống kê có phạm vi của stock, inventory và purchasing | Không cấp quyền đọc chi tiết |
| common, config | Kiểu dữ liệu dùng chung, lỗi HTTP, cấu hình hạ tầng và security | Không chứa quy tắc kho |

Package gốc `com.supplyflow.<feature>`. Dùng `controller`, `service`, `repository`, `entity`, `dto`, `mapper`, `exception` khi có thành phần tương ứng. Constructor injection, controller nhận DTO và chuyển lệnh vào service. Service sở hữu transaction và mapping sang DTO trước khi ra khỏi ranh giới. Repository và entity chỉ dùng nội bộ. FK xuyên module được biểu diễn bằng ID trong Java. Không dùng quan hệ JPA để đi xuyên module. Kiểm tra hướng import và vòng phụ thuộc khi review theo TN-005.

## 4. Xác thực và phân quyền

[ADR 0002](../adr/0002-jwt-sessions.md) quy định thiết kế đề xuất. Spring Security xác thực JWT Bearer và thiết lập principal. AccessContext gồm actor, vai trò và tập kho hiện hành, được tạo phía server. Service kiểm tra quyền hành động trước khi đọc hay ghi. Kết quả danh sách luôn giới hạn theo kho trước khi đếm, lọc và phân trang. Với thay đổi kho trên DRAFT, kiểm tra cả kho cũ và mới. Quyền H giới hạn theo action. Dashboard của ADMIN chỉ nhận số tổng hợp. Không tin actor, trạng thái, kho PO hoặc quyền do client khai.

```mermaid
sequenceDiagram
    actor C as Người dùng
    participant A as Auth
    participant U as User
    participant D as PostgreSQL
    C->>A: API-001 thông tin đăng nhập
    A->>U: Tra tài khoản và xác minh mật khẩu
    alt Sai thông tin hoặc tài khoản khóa
        A-->>C: 401 thông báo chung
    else Hợp lệ
        A->>D: Lưu phiên jti và hạn dùng
        A-->>C: 200 JWT sau commit
        C->>A: API bảo vệ với Bearer
        A->>D: Kiểm tra phiên sau khi xác minh chữ ký
        A->>U: Đọc quyền hiện hành
        A-->>C: Kết quả theo quyền
        C->>A: API-002 đăng xuất
        A->>D: Thu hồi phiên hiện tại
        A-->>C: 204 sau commit
    end
```

## 5. Các luồng ghi sổ

Các nhánh thành công dưới đây giả định đã xác thực, có quyền thao tác và đủ quyền kho. Mọi lỗi trước commit đều thoát khỏi service qua exception và rollback theo mục 6. API-018 đến API-022 dùng chung cho hai hướng nhập và xuất.

### Nhập trực tiếp · UC-006

```mermaid
sequenceDiagram
    actor C as Người lập
    participant S as Stock
    participant I as Inventory
    participant D as PostgreSQL
    C->>S: API-018 tạo DRAFT IN
    S-->>C: 201 ID và version
    C->>S: API-022 ghi sổ
    S->>D: BEGIN, khóa phiếu
    S->>S: Kiểm tra kho, DRAFT, version và dòng
    S->>I: Cộng số lượng theo kho và SKU
    I->>D: Khởi tạo nếu thiếu, khóa và cập nhật tồn
    S->>D: Movement từng dòng, POSTED và audit qua Audit
    S->>D: COMMIT
    S-->>C: 201 phiếu POSTED
```

### Xuất kho · UC-007

```mermaid
sequenceDiagram
    actor C as Người lập
    participant S as Stock
    participant I as Inventory
    participant D as PostgreSQL
    C->>S: API-018 tạo DRAFT OUT
    S-->>C: 201 ID và version
    C->>S: API-022 ghi sổ
    S->>D: BEGIN, khóa phiếu
    S->>S: Kiểm tra quyền, trạng thái, version và dòng
    S->>I: Tổng xuất theo kho và SKU
    I->>D: Khóa theo thứ tự, đọc tồn mới nhất
    alt Bất kỳ SKU thiếu tồn
        I-->>S: INSUFFICIENT_STOCK
        S->>D: ROLLBACK
        S-->>C: 409 giữ DRAFT
    else Đủ mọi dòng
        I->>D: Trừ tồn
        S->>D: Movement từng dòng, POSTED và audit qua Audit
        S->>D: COMMIT
        S-->>C: 201 phiếu POSTED
    end
```

### Nhận PO · UC-011

```mermaid
sequenceDiagram
    actor C as Người nhận
    participant P as Purchasing
    participant S as Stock
    participant I as Inventory
    participant D as PostgreSQL
    C->>P: API-033 nhận hàng
    P->>D: BEGIN, khóa PO và đọc dòng
    P->>P: Kiểm tra quyền kho, APPROVED, version và khớp đủ từng dòng
    alt Không hợp lệ
        P->>D: ROLLBACK
        P-->>C: 403, 409 hoặc 422
    else Hợp lệ
        P->>S: Nhập theo ID PO và các dòng đã duyệt
        S->>D: Tạo phiếu nhập liên kết PO
        S->>I: Áp dụng tổng nhập
        I->>D: Khóa và cộng tồn
        S->>D: Movement, POSTED và audit qua Audit
        S-->>P: ID phiếu
        P->>D: RECEIVED và audit qua Audit
        P->>D: COMMIT
        P-->>C: 201 kết quả nhận hàng
    end
```

## 6. Transaction, cạnh tranh và xử lý lỗi

- Mỗi command mở một transaction tại service ngoài cùng. Các service tham gia cùng transaction manager PostgreSQL, propagation REQUIRED. Thao tác ghi nội bộ của inventory, stock nhận PO và audit yêu cầu transaction đang hoạt động. Không commit riêng. Ràng buộc lỗi nghiệp vụ, lỗi lưu và lỗi commit phải truyền ra để rollback, kể cả checked exception nếu sử dụng.
- [ADR 0003](../adr/0003-stock-transactions.md) và [thiết kế dữ liệu](database.md) xác định thứ tự khóa, kiểm tra version, khởi tạo dòng tồn và chống lặp. Chỉ phản hồi thành công sau commit. Sau mất phản hồi, đọc lại trạng thái trước khi quyết định gửi lại. Không tự động lặp POST tạo mới.
- Controller advice ánh xạ lỗi miền, validation và lỗi database đã nhận diện theo [hợp đồng lỗi](api.md). Security entry point và access denied handler dùng cùng định dạng. Lỗi bất ngờ chỉ trả mã tương quan và thông báo chung. Không trả tên constraint hay stack trace.
- Truy vấn dùng transaction read-only. Dùng một snapshot nhất quán cho nhiều truy vấn cần cùng mốc, ví dụ tổng hợp dashboard và dữ liệu phân trang kèm tổng số.

## 7. Logging, audit và cấu hình

Sinh correlationId cho mỗi request, đưa vào log, header và lỗi. Log có thời điểm UTC, actor ID nếu có, API ID, loại thao tác, kết quả, thời gian xử lý và mã lỗi. Không ghi mật khẩu, token, header xác thực, nội dung request hoặc dữ liệu thật. Ghi lỗi sau rollback trong log vận hành. Audit thành công dùng cùng transaction theo đề xuất OQ-006, phân biệt với log vận hành. Dùng actor từ principal, lưu loại và ID đối tượng, kho nếu áp dụng. Danh sách sự kiện theo BR-016.

Dùng Gradle Groovy DSL và Wrapper. Cấu hình chung trong application.yml và override theo dev, test, prod. DB_URL, DB_USERNAME, DB_PASSWORD dành cho runtime, SPRING_FLYWAY_URL, SPRING_FLYWAY_USER, SPRING_FLYWAY_PASSWORD dành cho Flyway. Khóa ký, issuer, audience và thời hạn JWT được cung cấp qua cấu hình môi trường hoặc secret store, thiếu cấu hình bắt buộc thì dừng khởi động. VITE_* chỉ chứa thông tin công khai. Health chỉ trả trạng thái tổng hợp, Swagger và OpenAPI chỉ mở ở dev. Test tích hợp dùng Testcontainers PostgreSQL.

## 8. Truy vết và đánh đổi

Các số trong bảng dùng tiền tố FR-, API- và TC- tương ứng. Mỗi TC dùng các AC của US cùng số trong [SRS](../business/SRS.md#17-requirements-traceability-matrix) và [Test Cases](../testing/test-cases.md). Dấu * chỉ P1. Các bảng ghi audit liên quan còn áp dụng hàng 012.

| FR | Module | Bảng chính | API | TC |
| --- | --- | --- | --- | --- |
| 001 | auth, user | auth_sessions, users | 001–002 | 001 |
| 002 | user, auth | users, user_warehouses, warehouses và auth_sessions khi khóa | 003–006 | 002 |
| 003 | product | products, skus | 007–012 | 003 |
| 004 | warehouse | warehouses | 013–016 | 004 |
| 005 | inventory | inventory_balances, skus | 017 | 005 |
| 006 | stock, inventory | stock_documents, stock_document_items, inventory_balances, stock_movements | 018–022 IN | 006 |
| 007 | stock, inventory | stock_documents, stock_document_items, inventory_balances, stock_movements | 018–022 OUT | 007 |
| 008 | stock | stock_movements, stock_document_items, stock_documents | 020, 023 | 008 |
| 009 | supplier | suppliers | 024–026 | 009 |
| 010 | purchasing | purchase_orders, purchase_order_items, suppliers | 027–032 | 010 |
| 011 | purchasing, stock, inventory | purchase_orders, purchase_order_items và các bảng của FR-006 | 028–029, 033 | 011 |
| 012 | audit | audit_logs | Nội bộ khi ghi tài khoản, danh mục, ghi sổ và chuyển trạng thái PO | 012 |
| 013* | dashboard | inventory_balances, stock_documents, stock_document_items, stock_movements, purchase_orders, warehouses, skus, products | 034 | 013 |
| 014* | audit | audit_logs | 035–036 | 014 |

| NFR và ca xác minh | Điểm kiểm tra thiết kế |
| --- | --- |
| NFR-001 / TN-001 | Mục 4, truy cập ID, payload, lọc và tổng hợp chéo kho |
| NFR-002 / TN-002 | ADR 0002, phiên hết hạn, logout, CSRF, log và băm mật khẩu |
| NFR-003 / TN-003 | ADR 0003, tranh chấp SKU, chống lặp, rollback trên PostgreSQL |
| NFR-004 / TN-004 | API-017, 023 và index tương ứng. Đo theo cấu hình đề xuất ở SRS mục 8 sau OQ-008 |
| NFR-005 / TN-005 | Mục 3, import và migration, quyền runtime |
| NFR-006 / TN-006 | Mục 7, đối chiếu correlationId, health và profile |
| NFR-007 / TN-007 | Đối chiếu bảng trên với kết quả CI, kiểm thử lỗi và demo P0 |

Một tiến trình và database chung giúp ghi sổ nguyên tử, đổi lại triển khai các module cùng lúc và cần kiểm soát phụ thuộc bằng review. Đọc quyền mỗi request tăng chi phí truy vấn nhưng hỗ trợ thu hồi phiên. Khóa dòng giúp quyết định xuất dựa trên tồn hiện hành, có thể gây chờ tại SKU có lưu lượng cao. Lưu cả balance và movement tăng số lần ghi, đổi lại tra cứu tồn nhanh và có dữ liệu đối chiếu. Đo tải trước khi thêm tối ưu hóa.

## 9. Điểm cần xác nhận

Theo [SRS mục 18](../business/SRS.md#18-assumptions-and-open-questions), JWT đã được chỉ định cho SF-003. Cơ chế phiên, chính sách quyền và thời điểm thu hồi vẫn cần chốt (OQ-001). OQ-004 và OQ-009 đã chốt. Duyệt PO cần MANAGER khác người lập trong cùng phạm vi kho. API PO từ chối dòng trùng SKU. Chưa có quyền hay quy trình khởi tạo ADMIN đầu tiên trong SRS. Đề xuất quản trị viên môi trường cấp riêng qua quy trình vận hành được phê duyệt, không mở đăng ký công khai. Nếu không chốt cách cấp ngưỡng, FR-005 chỉ kiểm thử được bằng dữ liệu ngưỡng chuẩn bị sẵn.

## Phase 1.3.1 · Nhập hàng hóa vào DRAFT

1. StockInput nhận hướng từ route và kho trên phiếu. Đọc catalog, actor và ledger hiện có. Chỉ MANAGER hoặc STAFF được lập phiếu trong kho hoạt động được giao. Mock coi trạng thái không khai báo là hoạt động, trừ kho mẫu được đánh dấu ngừng. Không thêm API chuyển trạng thái.
2. BarcodeScanner nhận Enter trong ô riêng. Tra cứu đồng bộ chuỗi đã trim. Mỗi thao tác đọc phiên bản phiếu mới nhất qua ref và thay toàn bộ danh sách sau khi kiểm tra. Không có hàng đợi HTTP trong mock.
3. InventoryImportPanel đọc File tại máy. CSV theo dõi dấu nháy và dòng vật lý. XLSX dùng fflate 0.8.4 (MIT) giải nén có giới hạn, DOMParser đọc workbook, quan hệ nội bộ, chuỗi dùng chung và sheet đầu. Không chạy công thức, macro hay tải liên kết. Bỏ kết quả đọc cũ khi hủy hoặc đổi tệp.
4. draft.ts kiểm tra quyền, phiên bản và trạng thái, tra mã, gộp theo skuId, so tồn từng kho sau cộng dồn. Preview độc lập. Khi xác nhận, khóa thao tác lặp, tính lại từ dữ liệu mới nhất và so ID, phiên bản SKU với preview. Chỉ sau đó thay items một lần. Phiếu lưu theo người dùng trong store của tab. Không lưu nội dung tệp.
5. API-018/021 là điểm tích hợp dự kiến. API-022 vẫn phải kiểm tra quyền, version, trạng thái và tồn trong transaction theo ADR 0003. Frontend 1.3.1 không triển khai ghi sổ.

## Tuần 3 · Luồng trực tiếp trên REST

UI chọn adapter theo chế độ từ đầu phiên. Các trang tồn và lịch sử tải dữ liệu theo trang trong phạm vi được cấp. StockInput dùng danh mục REST, kiểm tra barcode qua API-011 và đọc lại dữ liệu trước khi hợp nhất tệp. Lưu nháp qua API-018/021. Mở nháp và đối chiếu nguồn qua API-020. Chỉ sau xác nhận mới gửi version đến API-022. Sau thành công, tải lại tồn và nháp. Khi mở lịch sử, đọc API-023 mới.

Stock khóa header trước khi thay dòng hay ghi sổ. Catalog kiểm tra SKU dưới khóa chia sẻ. Inventory cập nhật từng cặp theo thứ tự SKU, trong transaction của Stock. Stock ghi movement từng dòng rồi cập nhật header và gọi Changes với kho, actor và ID phiếu. Lỗi bất kỳ hủy toàn bộ giao dịch. Không gọi dịch vụ mạng trong transaction. Xem [V4](database.md) và [kết quả thử cạnh tranh](../reports/week3-inventory-report.md).

DashboardService đọc một snapshot REPEATABLE READ qua InventoryMetrics, StockMetrics và OrderMetrics. AnalyticsScope lấy actor từ phiên. Mọi truy vấn xác định kho trước khi tổng hợp. ADMIN chỉ có kết quả tổng hợp. Màn hình REST tải lại khi mở trang hoặc đổi bộ lọc. Preview giữ adapter cũ.
