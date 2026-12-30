# SRS · SupplyFlow

## 1. Document Information & Version History

| Phiên bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 2026-12-11 | Hợp nhất đặc tả và bổ sung truy vết nghiệm thu. |
| 0.2 | 2026-12-12 | SF-002 · Bổ sung truy vết từ BRD, điều kiện chuyển trạng thái, ca lỗi và câu hỏi mở. Chưa phê duyệt các đề xuất. |

SRS là nguồn đặc tả yêu cầu phần mềm chính thức. Product Owner xác nhận nghiệp vụ. Mức xác nhận của từng yêu cầu được ghi tại mục tương ứng.

## 2. Introduction

SupplyFlow giúp doanh nghiệp vừa và nhỏ quản lý hàng theo kho, đối chiếu tồn với chứng từ và truy vết trách nhiệm. Xem [BRD](BRD.md) để biết mục tiêu kinh doanh và bằng chứng thành công.

## 3. Purpose and Scope

Sáu tuần là mốc đã chốt. Phân nhóm P0/P1 dưới đây là đề xuất W1-01 để Product Owner xác nhận theo OQ-008. P0 là điều kiện nghiệm thu lõi. P1 làm sau khi các kịch bản P0 đạt và còn năng lực trong mốc sáu tuần.

Mức ưu tiên của từng chức năng được ghi tại [mục 7](#7-functional-requirements).

Theo [lộ trình sáu tuần](../roadmap.md), tuần 1 chốt yêu cầu, tuần 2 làm auth và danh mục, tuần 3 hoàn tất luồng kho, tuần 4 làm mua hàng, tuần 5 hoàn thiện audit P0 và thực hiện P1 nếu đủ năng lực, tuần 6 nghiệm thu. Kiểm thử quyền, transaction và concurrency đi cùng luồng P0.

### Ngoài phạm vi

- Nhận PO từng phần, nhận vượt đơn, trả nhà cung cấp hoặc quy trình đổi trả khách.
- Chuyển kho, giữ hàng, backorder, kiểm kê và điều chỉnh hoặc đảo phiếu POSTED.
- Lô, serial, hạn dùng, vị trí kệ, quy đổi đơn vị hoặc số lượng lẻ.
- Tích hợp kế toán, tính giá vốn, thanh toán, ERP hoặc dự báo nhu cầu.
- Phê duyệt nhiều cấp, workflow tùy biến và gửi cảnh báo qua email/SMS.

Các tình huống vận hành phát sinh ngoài phạm vi cần Product Owner quyết định riêng trước khi thay đổi MVP.

## 4. Definitions and Glossary

| Thuật ngữ | Định nghĩa |
| --- | --- |
| Product | Sản phẩm ở cấp danh mục, có thể có nhiều SKU. |
| SKU | Mã định danh đơn vị hàng được quản lý tồn. Mã duy nhất toàn hệ thống theo BR-001. |
| Warehouse | Kho chứa hàng và là phạm vi phân quyền nghiệp vụ. |
| Inventory / On-hand | Tồn hiện tại đã ghi sổ của một cặp kho–SKU. |
| Minimum Stock Threshold | Ngưỡng tồn dùng để cảnh báo khi on-hand thấp hơn ngưỡng. |
| Stock In / Stock Out | Chứng từ nhập hoặc xuất làm tăng hoặc giảm tồn sau khi được ghi sổ. |
| DRAFT / POSTED | DRAFT là phiếu có thể chuẩn bị trước khi ghi sổ. POSTED là phiếu đã ghi sổ và bất biến. |
| Stock Movement | Dòng biến động đã ghi sổ, truy được về dòng chứng từ nguồn và kho–SKU. |
| Supplier | Nhà cung cấp hàng cho doanh nghiệp. |
| Purchase Order / PO | Đơn đặt hàng từ nhà cung cấp, được duyệt trước khi nhận hàng. |
| PENDING_APPROVAL / APPROVED / RECEIVED | PO đang chờ duyệt, đã được duyệt, hoặc đã nhận đủ. Tên trạng thái thuộc đề xuất BR-015. |
| RBAC | Phân quyền theo vai trò. SupplyFlow còn kiểm tra phạm vi kho trên tài nguyên. |
| Audit Log | Nhật ký hành động của người dùng hoặc hệ thống, phục vụ truy vết trách nhiệm. |
| Ghi sổ / Posting | Thao tác xác nhận phiếu, cập nhật tồn và ghi movement trong cùng transaction. |
| Idempotency | Yêu cầu lặp cho cùng thao tác chỉ có một hiệu ứng nghiệp vụ. |
| P0 / P1 | P0 là điều kiện nghiệm thu lõi, P1 làm sau khi P0 đạt và còn năng lực trong mốc MVP. |

## 5. Overall Description

Người dùng quản lý tài khoản và danh mục, lập chứng từ kho hoặc PO, sau đó dùng dữ liệu đã ghi sổ để tra cứu và đối chiếu. Repository hiện có nền tảng kỹ thuật, route giữ chỗ và migration khởi tạo. Các FR mô tả hệ thống mục tiêu. Xem [SDD](../design/SDD.md) cho thiết kế theo module.

## 6. Stakeholders and User Roles

| Bên liên quan | Trách nhiệm |
| --- | --- |
| Product Owner | Xác nhận phạm vi, quyền và các câu hỏi mở. |
| Đại diện vận hành kho | Xác nhận tình huống nhập, xuất và nhận hàng. |
| Đại diện mua hàng và quản lý danh mục | Xác nhận quy trình PO và chính sách danh mục tương ứng. |
| Nhóm kỹ thuật / Solution Architect | Chốt thiết kế, đối chiếu NFR và bằng chứng nghiệm thu. |

| Vai trò | Trách nhiệm |
| --- | --- |
| ADMIN | Quản trị hệ thống, tài khoản, phân quyền. Quyền quản trị danh mục theo đề xuất OQ-001. |
| MANAGER | Quản lý nghiệp vụ trong kho được cấp quyền. |
| STAFF | Thao tác nhập, xuất và tra cứu tồn trong kho được phân công. |

Quyền thao tác theo [ma trận RBAC đề xuất](#11-rbac-permission-matrix).

## 7. Functional Requirements

Các FR là baseline đề xuất. Xem [quy tắc đã chốt](#10-business-rules) và [các quyết định đang mở](#18-assumptions-and-open-questions).

| Mã | Mức | Yêu cầu | Module |
| --- | --- | --- | --- |
| FR-001 | P0 | **Đăng nhập và đăng xuất.** Xác thực và kết thúc quyền truy cập của phiên hiện tại. | auth |
| FR-002 | P0 | **Quản lý người dùng và quyền kho.** Tạo, khóa tài khoản, gán vai trò và phạm vi kho. | user |
| FR-003 | P0 | **Quản lý Product và SKU.** Tự cấp mã sản phẩm duy nhất, bất biến dạng SP-00001. Tìm theo mã, bảo vệ mã SKU và lịch sử giao dịch. | product |
| FR-004 | P0 | **Quản lý kho.** Tạo, cập nhật và tra cứu kho theo quyền. | warehouse |
| FR-005 | P0 | **Tra cứu tồn và cảnh báo thấp.** Xem tồn theo kho–SKU và cảnh báo khi thấp hơn ngưỡng. | inventory |
| FR-006 | P0 | **Nhập kho trực tiếp.** Tạo, sửa DRAFT và ghi sổ phiếu nhập trực tiếp. | stock, inventory |
| FR-007 | P0 | **Xuất kho.** Tạo, sửa DRAFT và ghi sổ phiếu xuất với kiểm tra tồn và xử lý đồng thời. | stock, inventory |
| FR-008 | P0 | **Tra cứu Stock Movement History.** Xem biến động và chứng từ nguồn trong kho được cấp quyền. | stock |
| FR-009 | P0 | **Quản lý nhà cung cấp.** Duy trì danh mục và chọn nhà cung cấp cho PO. | supplier |
| FR-010 | P0 | **Lập và duyệt PO.** Lập PO cho một kho, trình duyệt và duyệt trước khi nhận. | purchasing |
| FR-011 | P0 | **Nhận hàng theo PO.** Nhận toàn bộ số lượng đã duyệt vào kho của PO. | purchasing, stock, inventory |
| FR-012 | P0 | **Ghi Audit Log.** Lưu dấu thao tác quản trị và chuyển trạng thái thành công. | audit |
| FR-013 | P1 | **Xem Dashboard (đã duyệt Phase 5.1).** Tổng hợp danh mục, kho, tồn theo đơn vị, số SKU dưới ngưỡng và hết hàng, số phiếu POSTED, xu hướng nhập xuất, top sản phẩm và trạng thái PO. MANAGER có thêm danh sách cảnh báo và biến động trong kho được cấp. | dashboard |
| FR-014 | P1 | **Tra cứu Audit Log.** Lọc audit theo thời gian, actor hoặc thao tác. | audit |
| FR-015 | PO duyệt 1.3.1 | ADMIN quản lý một barcode tùy chọn, duy nhất trên SKU toàn hệ thống. MANAGER và STAFF quét vào phiếu trực tiếp DRAFT trong kho được giao. | product, stock |
| FR-016 | PO duyệt 1.3.1 | MANAGER và STAFF xem trước, kiểm tra và xác nhận nhập hàng loạt Excel/CSV vào cùng DRAFT. | stock, inventory |

## 8. Non-functional Requirements

| Mã | Nhóm | Yêu cầu | Xác minh |
| --- | --- | --- | --- |
| NFR-001 | Bảo mật | Backend kiểm tra xác thực, vai trò và phạm vi kho trên các API cần bảo vệ theo BR-010. | Thử gọi API được bảo vệ khi chưa đăng nhập và xác nhận bị từ chối. Dùng tài khoản chỉ có kho A thử đọc chi tiết, lọc, tổng hợp và ghi dữ liệu kho B. Xác nhận không lộ dữ liệu và không có thay đổi. |
| NFR-002 | Bảo mật | Mật khẩu lưu dưới dạng băm một chiều theo cơ chế được Spring Security hỗ trợ. Secret, mật khẩu và token không xuất hiện trong Git, log, audit hay lỗi trả về. Thiết kế phiên và CSRF theo OQ-001. | Rà soát dữ liệu thử, cấu hình log và phản hồi của đăng nhập đúng, sai và hết quyền. Kiểm thử CSRF nếu dùng xác thực trình duyệt tự đính kèm credential. |
| NFR-003 | Toàn vẹn | PostgreSQL phải giữ được tính duy nhất của SKU, nguyên tử khi ghi sổ, chống trùng và tồn không âm theo BR-001, BR-002 và BR-006 đến BR-009. | Integration test trên PostgreSQL thử tạo SKU trùng, ghi lại phiếu/PO, lỗi dòng thứ hai và xuất đồng thời. Đối chiếu tồn, movement, trạng thái trước và sau. |
| NFR-004 | Hiệu năng | Mục tiêu đề xuất cho API danh sách tồn và lịch sử là p95 ≤ 500 ms, với 10 người dùng đồng thời, 5 kho, 5.000 cặp kho–SKU, 50.000 movement và trang 50 dòng. Cấu hình máy, dữ liệu và mục tiêu cần xác nhận theo OQ-008. | Chạy tải 10 phút sau 2 phút warm-up trên môi trường được thống nhất. Đo p95 và tỷ lệ lỗi, ghi lại cấu hình máy, kích thước dữ liệu và kịch bản đọc. |
| NFR-005 | Bảo trì | Duy trì Modular Monolith và Package by Feature. Module sở hữu dữ liệu và phối hợp qua service/DTO công khai. Schema thay đổi bằng migration Flyway có phiên bản. | Review import và call graph tại PR. Kiểm tra không truy cập repository module khác hay tạo phụ thuộc vòng. Kiểm tra migration trên PostgreSQL khi có thay đổi schema. |
| NFR-006 | Vận hành | Có thể truy vết lỗi ghi sổ bằng mã tương quan, loại thao tác và kết quả. Health chỉ trả trạng thái tổng hợp. Chính sách giữ audit chờ OQ-006. | Mô phỏng giao dịch thất bại, đối chiếu mã tương quan giữa phản hồi và log. Xác nhận health và log không công bố secret, payload nhạy cảm hoặc stack trace cho client. |
| NFR-007 | Kiểm thử | P0 có kiểm thử quy tắc và luồng lỗi. GitHub Actions xác minh build, lint và integration test theo cấu hình repo. | Đối chiếu FR, US, UC và BR với bộ test. Trước nghiệm thu, kiểm tra kết quả CI và kiểm thử vận hành cho các luồng P0. |

## 9. External Interface Requirements

- IF-001 · SPA trên trình duyệt cung cấp thao tác theo quyền và hiện cảnh báo tồn thấp trong màn hình tồn.
- IF-002 · API nghiệp vụ dùng JSON DTO, HTTP status theo ngữ nghĩa, danh từ số nhiều và kebab-case dưới `/api/v1`. Lỗi MVC dùng Problem Details. Quyền được kiểm tra tại backend theo BR-010.
- IF-003 · Health chỉ trả trạng thái tổng hợp. Tài liệu API chỉ mở ở profile `dev`.
- IF-004 · Phạm vi tích hợp với hệ thống ngoài theo [mục 3](#3-purpose-and-scope).

Xem [API Specification · Draft](../design/api.md) cho hợp đồng HTTP và các quyết định đang mở.

## 10. Business Rules

### Đã chốt

| Mã | Quy tắc | Điều kiện kiểm chứng |
| --- | --- | --- |
| BR-001 | Mã SKU duy nhất toàn hệ thống. | Hai yêu cầu tạo cùng mã chỉ có tối đa một yêu cầu thành công. Quy tắc chuẩn hóa mã cần xác nhận trong OQ-002. |
| BR-002 | Tồn của từng cặp kho–SKU không âm. | Xuất vượt tồn bị từ chối và không phát sinh movement. Xuất đúng bằng tồn được phép. |
| BR-003 | Số lượng mỗi dòng giao dịch là số nguyên dương. | Từ chối 0, số âm và số lẻ ở API. |
| BR-004 | Phiếu kho DRAFT không ảnh hưởng tồn và không sinh Stock Movement. | Tạo hoặc sửa DRAFT giữ nguyên tồn và lịch sử. |
| BR-005 | Phiếu kho POSTED bất biến. | API từ chối sửa hoặc xóa phiếu POSTED và không thực hiện lại nghiệp vụ ghi sổ. Phản hồi khi gửi lại yêu cầu theo OQ-005. |
| BR-006 | Mỗi phiếu chỉ được ghi sổ một lần. Mỗi PO chỉ có tối đa một lần nhận thành công. | Thử lại sau mất phản hồi hoặc gửi đồng thời không đổi tồn lần hai. Cơ chế nhận diện request trùng cần xác nhận trong OQ-005. |
| BR-007 | Cập nhật tồn, tạo movement và chuyển phiếu sang POSTED nằm trong cùng transaction. Với nhận PO, transaction đó còn chuyển PO sang RECEIVED và liên kết phiếu nhập. | Nếu transaction lỗi, truy vấn lại cho thấy tồn, movement và trạng thái giữ nguyên. |
| BR-008 | Một dòng thất bại thì rollback toàn bộ phiếu hoặc lần nhận PO. | Phiếu hai dòng, dòng thứ hai lỗi, dòng thứ nhất không để lại thay đổi. |
| BR-009 | Kiểm soát concurrency khi xuất trên cùng cặp kho–SKU. | Với tồn 10 và hai lệnh xuất đồng thời mỗi lệnh 7, tối đa một lệnh thành công. Trong ca thử không có lỗi khác, một lệnh thành công và tồn cuối là 3. |
| BR-010 | Backend kiểm tra xác thực, quyền thao tác API và phạm vi kho. | Chặn truy cập chéo kho qua URL, payload, danh sách hoặc tổng hợp. Thiếu quyền ở bất kỳ kho liên quan nào thì từ chối thao tác. |
| BR-011 | Danh mục đã phát sinh giao dịch phải được giữ lại để truy vết. | Từ chối xóa bản ghi danh mục đã được giao dịch tham chiếu. Chính sách ngừng sử dụng và xóa danh mục chưa được tham chiếu nằm ở OQ-007. |
| BR-012 | Cảnh báo khi tồn hiện tại thấp hơn ngưỡng tối thiểu. | Với ngưỡng 5, tồn 4 có cảnh báo, tồn 5 không có cảnh báo. Nơi đặt ngưỡng và cách hiển thị khi chưa cấu hình nằm ở OQ-003. |
| BR-013 | Chỉ nhận hàng của PO đã được duyệt. | Thử nhận PO DRAFT hoặc PENDING_APPROVAL bị từ chối trước khi phát sinh phiếu, movement hay cập nhật tồn. |
| BR-014 | MVP nhận toàn bộ PO trong một lần. | Số lượng nhận phải bằng số lượng duyệt của từng dòng. Từ chối nhận thiếu, thừa hoặc nhận thêm sau RECEIVED. |

### Đề xuất cần xác nhận

| Mã | Quy tắc dự kiến | Tham chiếu |
| --- | --- | --- |
| BR-015 | PO theo chuỗi DRAFT → PENDING_APPROVAL → APPROVED → RECEIVED. Chỉ sửa nội dung ở DRAFT. Phiếu nhập từ PO được tạo và POSTED trong thao tác nhận hàng. | OQ-004 |
| BR-016 | Ghi audit thành công cho thay đổi tài khoản, quyền, danh mục và các chuyển trạng thái nghiệp vụ quan trọng. Mỗi sự kiện có actor, thao tác, đối tượng, thời điểm, kho nếu áp dụng và kết quả. | OQ-006 |

Các chuyển trạng thái dự kiến đưa vào audit P0 gồm ghi sổ phiếu nhập/xuất, trình duyệt PO, duyệt PO và nhận PO. Xác nhận danh sách, chính sách lưu giữ và phạm vi sự kiện thất bại trước khi nghiệm thu FR-012.

## 11. RBAC Permission Matrix

BR-010 yêu cầu kiểm tra quyền ở backend và phạm vi kho. Ma trận dưới đây là đề xuất quyền thao tác cần xác nhận tại OQ-001 và OQ-004.

| Ký hiệu | Ý nghĩa |
| --- | --- |
| H | Quyền quản trị hoặc đọc toàn hệ thống cho thao tác được nêu |
| K | Quyền trong kho được cấp hoặc phân công |
| T | Chỉ đọc danh mục dùng chung để thực hiện nghiệp vụ được phép |
| — | Từ chối |

| Thao tác | FR | ADMIN | MANAGER | STAFF |
| --- | --- | --- | --- | --- |
| Đăng nhập và đăng xuất tài khoản của mình | FR-001 | Có | Có | Có |
| Tạo, khóa người dùng, gán vai trò và kho | FR-002 | H | — | — |
| Tạo, cập nhật Product/SKU và Supplier | FR-003, FR-009 | H | — | — |
| Đọc Product/SKU dùng chung | FR-003 | H | T | T |
| Đọc Supplier dùng chung | FR-009 | H | T | — |
| Tạo và cập nhật Warehouse | FR-004 | H | — | — |
| Đọc Warehouse | FR-004 | H | K | K |
| Xem tồn và cảnh báo | FR-005 | — | K | K |
| Tạo, sửa DRAFT, ghi sổ Stock In/Out trực tiếp | FR-006, FR-007 | — | K | K |
| Đọc Stock Movement và chứng từ nguồn | FR-008 | — | K | K |
| Lập, trình duyệt và phê duyệt PO | FR-010 | — | K | — |
| Xem PO đã duyệt để nhận và ghi nhận toàn bộ PO | FR-011 | — | K | K |
| Xem dashboard | FR-013 | H | K | — |
| Tra cứu Audit Log | FR-014 | H | — | — |

Ghi audit theo FR-012 là hành vi nội bộ của hệ thống, không có API để người dùng tự ghi. Mọi vai trò đều bị chặn sửa hoặc xóa phiếu POSTED. Xóa danh mục đã có giao dịch luôn bị chặn. Chính sách xóa danh mục chưa tham chiếu chờ OQ-007.

Backend xác thực actor từ phiên hiện tại, kiểm tra quyền thao tác, sau đó kiểm tra kho của tài nguyên. Với ghi dữ liệu, kiểm tra kho của mọi tài nguyên liên quan, gồm phiếu và kho đích của PO. Với đọc danh sách và dashboard, áp dụng giới hạn kho trước khi lọc, phân trang hay tổng hợp. Mã kho do client gửi chỉ là điều kiện truy vấn. Khi không có quyền kho, trả danh sách rỗng cho truy vấn tổng hợp trong phạm vi được cấp và từ chối truy cập kho cụ thể.

H chỉ áp dụng cho đúng thao tác ghi trong hàng tương ứng. Ví dụ, quyền xem dashboard toàn hệ thống không cấp quyền đọc chi tiết tồn. K yêu cầu quyền tại kho thực tế của tài nguyên, kể cả khi client khai kho khác. T không cấp quyền xem giao dịch. Theo đề xuất, STAFF đọc thông tin PO đã duyệt cần cho việc nhận hàng, không có quyền tra cứu riêng danh mục Supplier. Kiểm tra phiên hiện tại áp dụng sau bước xác thực đăng nhập.

## 12. Use Cases

Actor và các chuyển trạng thái chi tiết tuân theo [ma trận quyền đề xuất](#11-rbac-permission-matrix) và [quy trình](#14-business-workflows-and-state-diagrams). API kiểm tra quyền ở mỗi thao tác, kể cả các bước truy vấn.

### UC-001

**Đăng nhập và đăng xuất** · FR-001 · US-001 · BR-010

**Actor** ADMIN, MANAGER, STAFF.

**Precondition** Tài khoản tồn tại và đang hoạt động.

**Main flow**

1. Gửi thông tin đăng nhập.
2. Hệ thống xác thực.
3. Người dùng gọi API được cấp quyền.
4. Người dùng đăng xuất.

**Alternative flow** Thông tin sai hoặc tài khoản bị khóa bị từ chối với thông báo chung.

**Postcondition** Sau khi đăng xuất, quyền truy cập của phiên vừa kết thúc không còn hiệu lực.


### UC-002

**Quản lý người dùng và quyền kho** · FR-002 · US-002 · BR-010, BR-016

**Actor** ADMIN.

**Precondition** ADMIN đã xác thực.

**Main flow**

1. Tạo tài khoản hoặc chọn tài khoản hiện có.
2. Cập nhật vai trò, trạng thái hoặc danh sách kho.
3. Lưu và ghi audit.

**Alternative flow** Yêu cầu từ STAFF hoặc MANAGER bị từ chối.

**Postcondition** Tài khoản và quyền mới được dùng cho quyết định cấp quyền tiếp theo.


### UC-003

**Quản lý Product và SKU** · FR-003 · US-003 · BR-001, BR-010, BR-011, BR-016

**Actor** ADMIN.

**Precondition** ADMIN đã xác thực, có Product khi thêm SKU vào Product hiện hữu.

**Main flow**

1. Nhập Product và SKU.
2. Hệ thống kiểm tra tính duy nhất.
3. Lưu và cho phép tra cứu.

**Alternative flow** Mã SKU trùng hoặc yêu cầu xóa danh mục đã tham chiếu bị từ chối.

**Postcondition** Danh mục hợp lệ tồn tại và lịch sử vẫn truy vết được.


### UC-004

**Quản lý kho** · FR-004 · US-004 · BR-010, BR-011, BR-016

**Actor** ADMIN.

**Precondition** ADMIN đã xác thực.

**Main flow**

1. Nhập thông tin kho.
2. Lưu danh mục.
3. Người được phân công tra cứu kho.

**Alternative flow** Từ chối xóa kho có giao dịch hoặc tra cứu kho ngoài phạm vi.

**Postcondition** Kho được quản lý và quan hệ với chứng từ trước đó được giữ lại.


### UC-005

**Tra cứu tồn và cảnh báo thấp** · FR-005 · US-005 · BR-002, BR-010, BR-012

**Actor** MANAGER, STAFF.

**Precondition** Người dùng được cấp quyền kho A.

**Main flow**

1. Chọn kho và SKU.
2. Đọc tồn đã commit.
3. So số lượng với ngưỡng.
4. Hiển thị trạng thái.

**Alternative flow** Kho ngoài quyền bị từ chối; cách hiển thị khi chưa cấu hình ngưỡng chờ OQ-003.

**Postcondition** Tồn và cảnh báo phản ánh cùng dữ liệu đã ghi sổ.


### UC-006

**Nhập kho trực tiếp** · FR-006 · US-006 · BR-003, BR-004, BR-005, BR-006, BR-007, BR-008, BR-010, BR-016

**Actor** MANAGER, STAFF.

**Precondition** Kho và SKU hợp lệ, người dùng có quyền ghi sổ tại kho.

**Main flow**

1. Tạo DRAFT.
2. Nhập các dòng.
3. Gửi ghi sổ.
4. Tăng tồn, tạo movement, chuyển POSTED trong cùng transaction.

**Alternative flow** Dòng có số lượng không hợp lệ hoặc lỗi khi ghi thì từ chối toàn bộ; yêu cầu lặp không ghi thêm.

**Postcondition** Phiếu POSTED bất biến và mỗi dòng phát sinh một movement.


### UC-007

**Xuất kho** · FR-007 · US-007 · BR-002, BR-003, BR-004, BR-005, BR-006, BR-007, BR-008, BR-009, BR-010, BR-016

**Actor** MANAGER, STAFF.

**Precondition** Kho và SKU hợp lệ, người dùng có quyền kho.

**Main flow**

1. Lập DRAFT.
2. Gửi ghi sổ.
3. Kiểm tra tồn trong transaction có kiểm soát đồng thời.
4. Giảm tồn, ghi movement và chuyển POSTED.

**Alternative flow** Nếu thiếu tồn hoặc một dòng lỗi, rollback toàn bộ; yêu cầu ghi sổ trùng không giảm tồn thêm.

**Postcondition** Tồn cuối không âm, phiếu thành công POSTED và mọi movement truy vết được.


### UC-008

**Tra cứu Stock Movement History** · FR-008 · US-008 · BR-004, BR-005, BR-007, BR-010

**Actor** MANAGER, STAFF.

**Precondition** Người dùng có quyền kho và có giao dịch đã ghi sổ.

**Main flow**

1. Chọn kho, SKU hoặc khoảng thời gian.
2. Xem nhập/xuất, số lượng và chứng từ nguồn.

**Alternative flow** Bộ lọc ngoài quyền không trả dữ liệu ngoài phạm vi; DRAFT không xuất hiện.

**Postcondition** Có thể đối chiếu movement với phiếu POSTED.


### UC-009

**Quản lý nhà cung cấp** · FR-009 · US-009 · BR-010, BR-011, BR-016

**Actor** ADMIN, MANAGER.

**Precondition** ADMIN có quyền duy trì danh mục, MANAGER có quyền mua hàng tại kho.

**Main flow**

1. ADMIN tạo hoặc cập nhật nhà cung cấp.
2. MANAGER tra cứu và chọn khi lập PO.

**Alternative flow** Từ chối xóa nhà cung cấp đã được giao dịch tham chiếu.

**Postcondition** PO truy được nhà cung cấp đã chọn.


### UC-010

**Lập và duyệt PO** · FR-010 · US-010 · BR-003, BR-010, BR-013, BR-015, BR-016

**Actor** MANAGER.

**Precondition** MANAGER có quyền tại kho nhận, có nhà cung cấp và SKU hợp lệ.

**Main flow**

1. Lập DRAFT.
2. Trình duyệt.
3. MANAGER có quyền duyệt kiểm tra và chuyển APPROVED.

**Alternative flow** Từ chối số lượng không hợp lệ, phê duyệt ngoài kho hoặc chuyển trạng thái sai.

**Postcondition** PO được duyệt giữ nguyên nội dung đặt hàng và tồn không đổi.


### UC-011

**Nhận hàng theo PO** · FR-011 · US-011 · BR-003, BR-005, BR-006, BR-007, BR-008, BR-010, BR-013, BR-014, BR-015, BR-016

**Actor** MANAGER, STAFF.

**Precondition** PO APPROVED, người nhận có quyền tại kho của PO.

**Main flow**

1. Đối chiếu từng dòng với PO.
2. Tạo phiếu nhập POSTED, tăng tồn, ghi movement và chuyển PO RECEIVED trong một transaction.

**Alternative flow** Từ chối PO chưa duyệt, nhận thiếu, nhận thừa hoặc lỗi một dòng; yêu cầu lặp không ghi thêm.

**Postcondition** PO RECEIVED liên kết đúng một phiếu nhập POSTED.


### UC-012

**Ghi Audit Log** · FR-012 · US-012 · BR-010, BR-016

**Actor** Hệ thống. Người thực hiện thao tác nguồn được ghi trong sự kiện.

**Precondition** Có thao tác nằm trong danh sách audit đã xác nhận.

**Main flow**

1. Hệ thống lấy actor và phạm vi từ ngữ cảnh backend.
2. Ghi sự kiện tương ứng với thao tác thành công.

**Alternative flow** Thao tác rollback không tạo bản ghi báo thành công; chính sách audit thất bại theo OQ-006.

**Postcondition** Sự kiện truy được actor, đối tượng, thời gian và kho nếu áp dụng.


### UC-013

**Xem Dashboard** · FR-013 · US-013 · BR-010, BR-012

**Actor** ADMIN, MANAGER.

**Precondition** ADMIN có quyền đọc toàn hệ thống theo ma trận đề xuất. MANAGER xem dữ liệu kho được cấp và nhận kết quả rỗng khi truy vấn tổng hợp mà chưa được cấp kho.

**Main flow**

1. Chọn phạm vi kho và khoảng thời gian cho số phiếu.
2. Tổng hợp cảnh báo theo tồn hiện tại và phiếu POSTED trong kỳ.

**Alternative flow** Kho ngoài quyền bị loại khỏi tổng hợp, hoặc yêu cầu kho cụ thể ngoài quyền bị từ chối.

**Postcondition** Chỉ số đối chiếu được với tồn và phiếu trong phạm vi.


### UC-014

**Tra cứu Audit Log** · FR-014 · US-014 · BR-010, BR-016

**Actor** ADMIN.

**Precondition** ADMIN có quyền tra cứu và có audit đã lưu.

**Main flow**

1. Nhập bộ lọc.
2. Hệ thống áp dụng quyền.
3. Mở chi tiết sự kiện.

**Alternative flow** Tài khoản ngoài ADMIN bị từ chối theo ma trận đề xuất.

**Postcondition** Sự kiện xem được và dữ liệu lịch sử giữ nguyên.

## 13. User Stories and Acceptance Criteria

Mỗi story dẫn chiếu đến các mã trong [quy tắc nghiệp vụ](#10-business-rules). Những tiêu chí dựa trên BR hoặc quyền đề xuất là kịch bản nghiệm thu dự kiến. Điều chỉnh các kịch bản đó sau khi Product Owner trả lời [câu hỏi mở](#18-assumptions-and-open-questions).

Mã tiêu chí có dạng `AC-xxx-yy`. Ví dụ, dòng 2 của US-007 là AC-007-02, thuộc TC-007. Mỗi biến thể trong một dòng được kiểm tra độc lập từ cùng trạng thái ban đầu. Trừ khi nêu khác, dữ liệu hợp lệ, người thao tác đủ quyền, không có lỗi hạ tầng hoặc giao dịch khác.

### US-001

**Đăng nhập và đăng xuất · P0** · FR-001 · UC-001 · BR-010

Với vai trò ADMIN, MANAGER, STAFF, tôi cần khả năng xác thực và kết thúc quyền truy cập của phiên hiện tại.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-001-01 | Tài khoản hoạt động và thông tin đúng | Đăng nhập rồi đăng xuất và dùng lại thông tin xác thực của phiên đó | API cho phép trước khi đăng xuất nếu đủ quyền và từ chối sau khi đăng xuất. |
| AC-001-02 | Một tài khoản bị khóa và một tài khoản có mật khẩu sai | Thử đăng nhập từng tài khoản | Cả hai bị từ chối với thông báo chung. |


### US-002

**Quản lý người dùng và quyền kho · P0** · FR-002 · UC-002 · BR-010, BR-016

Với vai trò ADMIN, tôi cần khả năng tạo, khóa tài khoản, gán vai trò và phạm vi kho.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-002-01 | MANAGER đang có quyền kho A và B | ADMIN bỏ quyền kho B rồi MANAGER gọi API kho B | API từ chối và quyền ở kho A vẫn dùng được. |
| AC-002-02 | STAFF đã đăng nhập | Gọi API gán quyền kho | Yêu cầu bị từ chối và quyền của người dùng không thay đổi. |
| AC-002-03 | Chưa có tài khoản thử | ADMIN tạo STAFF, gán kho A rồi khóa tài khoản sau lần đăng nhập đầu | Trước khi khóa, STAFF đọc được tồn A. Sau khi khóa, đăng nhập mới bị từ chối. |


### US-003

**Quản lý Product và SKU · P0** · FR-003 · UC-003 · BR-001, BR-010, BR-011, BR-016

Với vai trò ADMIN, tôi cần khả năng tạo và cập nhật danh mục, bảo vệ mã SKU và lịch sử giao dịch.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-003-01 | SKU mã SKU-01 đã tồn tại | Tạo SKU mới có cùng mã SKU-01 | Yêu cầu bị từ chối và chỉ có một SKU mang mã đó. |
| AC-003-02 | SKU đã có Stock Movement | ADMIN gọi API xóa SKU | SKU và movement vẫn tồn tại. |
| AC-003-03 | Mã SKU mới | ADMIN tạo Product và SKU rồi cập nhật tên Product | Tra cứu thấy tên mới và đúng SKU thuộc Product đó. |
| AC-003-04 | Hai Product khác nhau và cùng một mã SKU mới | Hai yêu cầu tạo SKU chạy đồng thời | Chỉ một SKU được lưu cho mã đó trên toàn hệ thống. |
| AC-003-05 | Hai sản phẩm được tạo đồng thời | Tra cứu từng mã SP sau khi đổi tên | Mỗi mã trả về đúng sản phẩm, giữ nguyên UUID, mã SP, liên kết SKU và mã vạch. |


### US-004

**Quản lý kho · P0** · FR-004 · UC-004 · BR-010, BR-011, BR-016

Với vai trò ADMIN, tôi cần khả năng tạo, cập nhật và tra cứu kho theo quyền.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-004-01 | STAFF chỉ được phân công kho A | Lấy danh sách kho và gọi chi tiết kho B | Danh sách chỉ có kho A và yêu cầu chi tiết kho B bị từ chối. |
| AC-004-02 | Kho đã phát sinh xuất kho | ADMIN yêu cầu xóa kho | Yêu cầu bị từ chối và lịch sử vẫn truy vết được. |
| AC-004-03 | Kho A chưa tồn tại | ADMIN tạo kho A rồi cập nhật tên kho | Tra cứu theo định danh trả tên mới và chỉ một kho có định danh đó. |


### US-005

**Tra cứu tồn và cảnh báo thấp · P0** · FR-005 · UC-005 · BR-002, BR-010, BR-012

Với vai trò MANAGER, STAFF, tôi cần khả năng xem tồn theo kho–SKU và cảnh báo khi thấp hơn ngưỡng.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-005-01 | Một cặp kho–SKU có ngưỡng 5 và tồn 4 | Tra cứu, sau đó nhập thêm 1 đơn vị và tra cứu lại | Lần đầu có cảnh báo và lần sau hết cảnh báo ở tồn 5. |
| AC-005-02 | STAFF chỉ có quyền kho A | Gửi bộ lọc tồn cho kho B | Không nhận được dữ liệu kho B. |
| AC-005-03 | Cùng SKU ở A và B có tồn lần lượt 10 và 6 | Ghi sổ nhập 3 rồi xuất 4 tại A, đọc lại cả hai kho | A lần lượt là 13 và 9, B vẫn là 6. Lịch sử mới chỉ có nhập 3 và xuất 4 ở A. |


### US-006

**Nhập kho trực tiếp · P0** · FR-006 · UC-006 · BR-003, BR-004, BR-005, BR-006, BR-007, BR-008, BR-010, BR-016

Với vai trò MANAGER, STAFF, tôi cần khả năng tạo, sửa DRAFT và ghi sổ phiếu nhập trực tiếp.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-006-01 | Tồn 10 và phiếu nhập DRAFT có một dòng số lượng 3 | Tra cứu lúc DRAFT rồi ghi sổ hai lần | Tồn lúc DRAFT là 10, tồn cuối là 13 và chỉ có một movement cho dòng đó. |
| AC-006-02 | Phiếu nhập POSTED | Thử sửa và xóa | Cả hai bị từ chối, nội dung phiếu, tồn và movement không đổi. |
| AC-006-03 | Phiếu nhập DRAFT có hai dòng hợp lệ và lỗi lưu được mô phỏng ở dòng thứ hai sau khi xử lý dòng đầu | Ghi sổ phiếu | Tồn của cả hai SKU giữ nguyên, không có movement mới và phiếu vẫn DRAFT. |
| AC-006-04 | Tồn 10, DRAFT nhập 3 | Sửa thành 4 rồi gửi đồng thời hai lệnh ghi cùng phiếu | Trước ghi sổ tồn vẫn 10, chưa có movement. Sau đó phiếu POSTED, tồn 14, một movement nhập 4. |
| AC-006-05 | Có DRAFT hợp lệ | Gửi yêu cầu sửa số lượng thành 0, âm hoặc lẻ | API từ chối từng yêu cầu, giữ nguyên dòng cũ, tồn và movement. |


### US-007

**Xuất kho · P0** · FR-007 · UC-007 · BR-002, BR-003, BR-004, BR-005, BR-006, BR-007, BR-008, BR-009, BR-010, BR-016

Với vai trò MANAGER, STAFF, tôi cần khả năng ghi sổ phiếu xuất với kiểm tra tồn và xử lý đồng thời.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-007-01 | Tồn 10 và hai phiếu xuất 7 cùng kho–SKU | Ghi sổ đồng thời cả hai phiếu | Một phiếu POSTED, phiếu còn lại vẫn DRAFT, tồn cuối 3 và chỉ phiếu thành công có movement. |
| AC-007-02 | Phiếu hai dòng, dòng đầu đủ tồn và dòng sau thiếu | Ghi sổ phiếu | Cả hai tồn giữ nguyên, không có movement mới và phiếu vẫn DRAFT. |
| AC-007-03 | Tồn 7, DRAFT xuất 6 | Sửa thành 7 rồi ghi sổ và gửi lại sau mất phản hồi | Sửa DRAFT không đổi tồn. Sau ghi sổ tồn 0, một movement xuất 7, phiếu POSTED. |
| AC-007-04 | Phiếu xuất POSTED | Thử sửa và xóa | Cả hai bị từ chối, phiếu, tồn và lịch sử giữ nguyên. |
| AC-007-05 | STAFF chỉ có kho A, phiếu xuất DRAFT thuộc B | Gửi lệnh ghi sổ bằng ID phiếu B nhưng khai kho A | Bị từ chối, phiếu vẫn DRAFT, không đổi tồn hoặc movement ở cả hai kho. |


### US-008

**Tra cứu Stock Movement History · P0** · FR-008 · UC-008 · BR-004, BR-005, BR-007, BR-010

Với vai trò MANAGER, STAFF, tôi cần khả năng xem biến động và chứng từ nguồn trong kho được cấp quyền.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-008-01 | Kho A có một phiếu POSTED và một phiếu DRAFT cùng SKU | Lọc lịch sử theo kho A và SKU | Lịch sử có movement của phiếu POSTED, kèm tham chiếu, và không có dòng DRAFT. |
| AC-008-02 | MANAGER chỉ có kho A | Truy cập movement thuộc kho B bằng ID | Yêu cầu bị từ chối và không lộ chứng từ nguồn. |
| AC-008-03 | Hai movement cùng SKU ở kho A, chỉ một thuộc kỳ lọc | Lọc theo kho, SKU và kỳ | Chỉ thấy movement trong kỳ với hướng, số lượng và dòng phiếu nguồn tương ứng. |


### US-009

**Quản lý nhà cung cấp · P0** · FR-009 · UC-009 · BR-010, BR-011, BR-016

Với vai trò ADMIN, MANAGER, tôi cần khả năng duy trì danh mục và chọn nhà cung cấp cho PO.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-009-01 | Nhà cung cấp đã xuất hiện trên PO đã nhận | ADMIN yêu cầu xóa nhà cung cấp | Yêu cầu bị từ chối và PO vẫn truy được nhà cung cấp. |
| AC-009-02 | MANAGER có quyền kho A | Tra cứu nhà cung cấp và gọi API sửa danh mục | Tra cứu thành công, yêu cầu sửa bị từ chối theo ma trận đề xuất. |
| AC-009-03 | Nhà cung cấp mới | ADMIN tạo và cập nhật tên rồi MANAGER chọn khi lập PO | PO tham chiếu đúng nhà cung cấp vừa cập nhật. |


### US-010

**Lập và duyệt PO · P0** · FR-010 · UC-010 · BR-003, BR-010, BR-013, BR-015, BR-016

Với vai trò MANAGER, tôi cần khả năng lập PO cho một kho, trình duyệt và duyệt trước khi nhận.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-010-01 | PO DRAFT có số lượng hợp lệ tại kho A | MANAGER được cấp quyền trình duyệt rồi người có quyền duyệt phê duyệt | PO lần lượt PENDING_APPROVAL và APPROVED, tồn chưa đổi. |
| AC-010-02 | PO đang PENDING_APPROVAL ở kho B và MANAGER chỉ có kho A | Gọi API duyệt | Yêu cầu bị từ chối và PO vẫn PENDING_APPROVAL. |
| AC-010-03 | PO DRAFT | Gọi duyệt trực tiếp khi chưa trình | Theo BR-015, từ chối, PO vẫn DRAFT, tồn và movement không đổi. |
| AC-010-04 | PO ở PENDING_APPROVAL hoặc APPROVED | Thử sửa số lượng | Theo BR-015, từ chối, giữ nguyên trạng thái và số lượng. |


### US-011

**Nhận hàng theo PO · P0** · FR-011 · UC-011 · BR-003, BR-005, BR-006, BR-007, BR-008, BR-010, BR-013, BR-014, BR-015, BR-016

Với vai trò MANAGER, STAFF, tôi cần khả năng nhận toàn bộ số lượng đã duyệt vào kho của PO.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-011-01 | PO APPROVED có hai dòng số lượng 2 và 3 | Nhận đủ rồi gửi lại yêu cầu nhận | Mỗi SKU tăng đúng số lượng một lần, PO RECEIVED, có một phiếu và hai movement. |
| AC-011-02 | PO có hai dòng, dòng thứ hai đặt 3 | Nhận đủ khi DRAFT hoặc PENDING_APPROVAL. Khi APPROVED, thử nhận 2 hoặc 4 ở dòng thứ hai | Từ chối, không tạo phiếu hay movement, tồn không đổi và PO giữ trạng thái ban đầu. |
| AC-011-03 | PO APPROVED có hai dòng hợp lệ và lỗi lưu được mô phỏng ở dòng thứ hai sau khi xử lý dòng đầu | Nhận đủ hai dòng | PO vẫn APPROVED, tồn của cả hai SKU giữ nguyên và không có phiếu nhập hay movement mới. |
| AC-011-04 | Hai người có quyền nhận cùng PO APPROVED gồm hai SKU số lượng 2 và 3 | Cùng gửi lệnh nhận đủ | Một PO RECEIVED liên kết đúng một phiếu POSTED, hai movement, tồn tăng lần lượt 2 và 3 tại kho PO. |
| AC-011-05 | PO APPROVED thuộc B, người nhận chỉ có kho A | Yêu cầu nhận PO vào A | Từ chối, PO vẫn APPROVED, không tạo phiếu, không đổi tồn hay movement ở cả hai kho. |


### US-012

**Ghi Audit Log · P0** · FR-012 · UC-012 · BR-010, BR-016

Với vai trò ADMIN, tôi cần khả năng truy vết thay đổi qua nhật ký do hệ thống ghi.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-012-01 | ADMIN đổi quyền người dùng và MANAGER ghi sổ phiếu | Kiểm tra bản ghi audit sau hai thao tác thành công | Mỗi thao tác có sự kiện với actor, đối tượng, thời gian, kết quả và kho nếu áp dụng. |
| AC-012-02 | Phiếu không ghi sổ được do thiếu tồn | Kiểm tra dữ liệu audit | Không có sự kiện ghi sổ thành công cho phiếu đó. |
| AC-012-03 | Danh sách sự kiện đã chốt theo OQ-006 | Thực hiện từng thao tác thành công và kiểm tra dữ liệu lưu | Với từng thao tác có sự kiện đúng các trường BR-016, không chứa secret. |


### US-013

**Xem Dashboard · P1** · FR-013 · UC-013 · BR-010, BR-012

Với vai trò ADMIN, MANAGER, tôi cần khả năng xem số SKU dưới ngưỡng và số phiếu đã ghi sổ theo kho.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-013-01 | Kho A có 2 SKU dưới ngưỡng, kho B có 3, MANAGER chỉ có quyền kho A | Mở dashboard tổng hợp | Số SKU dưới ngưỡng là 2. |
| AC-013-02 | Trong kỳ có một phiếu POSTED và một phiếu DRAFT ở kho A | Lọc dashboard theo kỳ bao phủ cả hai phiếu | Số phiếu đã ghi sổ là 1. |
| AC-013-03 | MANAGER chưa được cấp kho | Mở tổng hợp rồi chọn kho A | Tổng hợp rỗng, yêu cầu riêng cho A bị từ chối. |


### US-014

**Tra cứu Audit Log · P1** · FR-014 · UC-014 · BR-010, BR-016

Với vai trò ADMIN, tôi cần khả năng lọc audit theo thời gian, actor hoặc thao tác.

| Mã AC | Given | When | Then |
| --- | --- | --- | --- |
| AC-014-01 | Có audit của hai actor trong cùng khoảng thời gian | ADMIN lọc theo khoảng đó và một actor | Chỉ trả sự kiện của actor được chọn trong khoảng lọc. |
| AC-014-02 | STAFF đã đăng nhập | Gọi API tra cứu audit | Yêu cầu bị từ chối. |
| AC-014-03 | Có sự kiện duyệt và nhận PO | ADMIN lọc theo thao tác nhận PO | Chỉ thấy sự kiện nhận PO. |

## 14. Business Workflows and State Diagrams

Mọi thao tác kiểm tra quyền API và kho theo BR-010. Sơ đồ mua hàng thể hiện tên trạng thái và bước trình duyệt dự kiến theo BR-015. Ràng buộc duyệt trước khi nhận và chỉ nhận toàn bộ một lần đã chốt.

**Đối chiếu tồn · UC-005, UC-008.** Chọn cùng kho–SKU và hai mốc đọc nhất quán. Tồn cuối bằng tồn đầu cộng tổng nhập đã commit (kể cả nhận PO) trừ tổng xuất đã commit giữa hai mốc. Đối chiếu từng movement với dòng nguồn, loại DRAFT và giao dịch rollback. So tồn cuối với ngưỡng theo BR-012.

**Điều kiện chung · BR-002 đến BR-010, BR-013 đến BR-015.** Kiểm tra số lượng từng dòng và tổng xuất theo kho–SKU trong giao dịch. Khi ghi sổ hoặc nhận PO, kiểm tra trạng thái hiện hành để chặn hiệu ứng lặp. Việc từ chối hoặc rollback chỉ loại bỏ thay đổi của yêu cầu đó, giữ kết quả của giao dịch khác đã commit. Các nhánh thất bại trong sơ đồ giả định không có yêu cầu khác thành công trên cùng chứng từ.

### Nhập kho trực tiếp · UC-006

```mermaid
flowchart TD
    A["Tạo hoặc sửa phiếu nhập DRAFT"] --> B["Yêu cầu ghi sổ"]
    B --> C{"Có quyền và phiếu hợp lệ?"}
    C -- Không --> E["Từ chối, giữ nguyên dữ liệu"]
    C -- Có --> D["Trong cùng transaction: tăng tồn, tạo movement, chuyển POSTED"]
    D --> F{"Commit thành công?"}
    F -- Có --> G["Trả phiếu POSTED"]
    F -- Không --> H["Rollback toàn bộ, phiếu vẫn DRAFT"]
```

### Xuất kho · UC-007

```mermaid
flowchart TD
    A["Tạo hoặc sửa phiếu xuất DRAFT"] --> B["Yêu cầu ghi sổ"]
    B --> C{"Có quyền và phiếu hợp lệ?"}
    C -- Không --> E["Từ chối, giữ nguyên dữ liệu"]
    C -- Có --> D["Kiểm soát đồng thời và kiểm tra tồn trong transaction"]
    D --> F{"Đủ tồn mọi dòng?"}
    F -- Không --> H["Rollback toàn bộ, phiếu vẫn DRAFT"]
    F -- Có --> I["Giảm tồn, tạo movement, chuyển POSTED"]
    I --> J{"Commit thành công?"}
    J -- Không --> H
    J -- Có --> K["Trả phiếu POSTED"]
```

### Mua hàng và nhận hàng · UC-010, UC-011

```mermaid
flowchart TD
    A["Lập PO cho một kho"] --> B["Trình duyệt"]
    B --> C["Người có quyền duyệt"]
    C --> D["Người có quyền kho yêu cầu nhận toàn bộ PO"]
    D --> E{"PO APPROVED và khớp mọi dòng?"}
    E -- Không --> F["Từ chối, giữ nguyên dữ liệu"]
    E -- Có --> G["Trong cùng transaction: tạo phiếu nhập POSTED, tăng tồn, ghi movement, chuyển PO RECEIVED"]
    G --> H{"Commit thành công?"}
    H -- Không --> I["Rollback toàn bộ, PO vẫn APPROVED"]
    H -- Có --> J["Trả PO RECEIVED và tham chiếu phiếu nhập"]
```

Ghi sổ hoặc nhận hàng lần nữa chỉ trả kết quả đã có hoặc báo xung đột theo hợp đồng API sẽ chốt ở OQ-005. Cả hai cách đều giữ nguyên tồn và lịch sử theo BR-006. Luồng lỗi và cạnh tranh tồn được nghiệm thu qua US-006, US-007 và US-011.

### Trạng thái phiếu kho trực tiếp

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> DRAFT: Cập nhật phiếu hoặc ghi sổ thất bại
    DRAFT --> POSTED: Ghi sổ thành công
    POSTED --> [*]
```

Phiếu nhập từ PO được tạo và ghi sổ trong cùng lần nhận. Người dùng chỉ thấy phiếu POSTED sau khi transaction commit. Một lần nhận thất bại giữ PO ở APPROVED và không để lại phiếu nhập đã commit.

### Trạng thái đơn mua · Đề xuất BR-015

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> PENDING_APPROVAL: Trình duyệt
    PENDING_APPROVAL --> APPROVED: Phê duyệt
    APPROVED --> APPROVED: Nhận thất bại
    APPROVED --> RECEIVED: Nhận toàn bộ thành công
    RECEIVED --> [*]
```

OQ-004 yêu cầu MANAGER khác người lập, có quyền kho nhận. Không hủy hoặc từ chối trong MVP.

Theo BR-015, chỉ PO DRAFT được sửa nội dung và trình duyệt. Chỉ PO PENDING_APPROVAL được duyệt. Các bước này không sinh movement. Khi nhận, đối chiếu kho, SKU và số lượng theo từng dòng đã duyệt. RECEIVED kết thúc luồng. Không suy diễn quyền hủy hoặc từ chối từ sơ đồ.

## 15. Data Requirements

| Dữ liệu | Yêu cầu |
| --- | --- |
| DR-001 · Tài khoản | Trạng thái tài khoản, vai trò và phạm vi kho. Mật khẩu tuân theo NFR-002. |
| DR-002 · Danh mục | Barcode là chuỗi tùy chọn, bỏ khoảng trắng hai đầu, giữ số 0 đầu và phân biệt hoa thường. Quan hệ Product–SKU, mã SKU duy nhất và tham chiếu danh mục từ chứng từ theo BR-001 và BR-011. |
| DR-003 · Tồn hiện tại | Tồn đã ghi sổ theo cặp kho–SKU, áp dụng BR-002 và BR-012. Cách lưu ngưỡng chờ OQ-003. |
| DR-004 · Phiếu và movement | Phiếu có kho, trạng thái, các dòng SKU và số lượng. Ghi nhận thời điểm ghi sổ để lọc lịch sử và đếm phiếu trong kỳ. Movement có hướng nhập/xuất, số lượng và tham chiếu dòng nguồn. |
| DR-005 · PO | Nhà cung cấp, kho nhận, các dòng SKU và số lượng, trạng thái và liên kết đúng một phiếu nhập sau khi nhận thành công. |
| DR-006 · Audit | Trường và phạm vi sự kiện theo BR-016. Chính sách lưu giữ chờ OQ-006. |

Xem [Database Design · Draft](../design/database.md) cho mô hình lưu trữ.

## 16. System Constraints

CON-001 · MVP có mốc sáu tuần. Backend dùng Java 21, Spring Boot, Gradle Groovy DSL và Modular Monolith theo [ADR 0001](../adr/0001-modular-monolith.md). Frontend dùng React và TypeScript. Dữ liệu lưu trong PostgreSQL và thay đổi schema qua Flyway. Docker Compose và GitHub Actions là nền tảng vận hành và CI của dự án.

## 17. Requirements Traceability Matrix

| Mục tiêu [BRD](BRD.md) | FR liên quan | Bằng chứng trọng tâm |
| --- | --- | --- |
| BG-001 | FR-003 đến FR-008, FR-011, FR-013 nếu làm P1 | AC-005-03, TC-008, TC-011, TC-013 nếu làm P1 |
| BG-002 | FR-006, FR-007, FR-011 | TC-006, TC-007, TC-011, TN-003 |
| BG-003 | FR-001, FR-002 và mọi thao tác theo mục 11 | TC-001, TC-002, TN-001, TN-002 |
| BG-004 | FR-009 đến FR-012, FR-014 nếu làm P1 | TC-009 đến TC-012, TC-014 nếu làm P1 |

Các cột BR gồm cả đề xuất BR-015 và BR-016. Mỗi TC bao phủ toàn bộ AC của US cùng số. Với mọi API được bảo vệ, áp dụng BR-010 và TN-001 kể cả khi vai trò chỉ đọc. Kiểm tra audit của các thao tác nguồn qua TC-012 sau khi chốt OQ-006.

| FR | BR | Use Case | User Story và tiêu chí | Kiểm thử dự kiến |
| --- | --- | --- | --- | --- |
| FR-001 | BR-010 | [UC-001](#uc-001) | [US-001](#us-001) | [TC-001](../testing/test-cases.md#tc-001) |
| FR-002 | BR-010, BR-016 | [UC-002](#uc-002) | [US-002](#us-002) | [TC-002](../testing/test-cases.md#tc-002) |
| FR-003 | BR-001, BR-010, BR-011, BR-016 | [UC-003](#uc-003) | [US-003](#us-003) | [TC-003](../testing/test-cases.md#tc-003) |
| FR-004 | BR-010, BR-011, BR-016 | [UC-004](#uc-004) | [US-004](#us-004) | [TC-004](../testing/test-cases.md#tc-004) |
| FR-005 | BR-002, BR-010, BR-012 | [UC-005](#uc-005) | [US-005](#us-005) | [TC-005](../testing/test-cases.md#tc-005) |
| FR-006 | BR-003, BR-004, BR-005, BR-006, BR-007, BR-008, BR-010, BR-016 | [UC-006](#uc-006) | [US-006](#us-006) | [TC-006](../testing/test-cases.md#tc-006) |
| FR-007 | BR-002, BR-003, BR-004, BR-005, BR-006, BR-007, BR-008, BR-009, BR-010, BR-016 | [UC-007](#uc-007) | [US-007](#us-007) | [TC-007](../testing/test-cases.md#tc-007) |
| FR-008 | BR-004, BR-005, BR-007, BR-010 | [UC-008](#uc-008) | [US-008](#us-008) | [TC-008](../testing/test-cases.md#tc-008) |
| FR-009 | BR-010, BR-011, BR-016 | [UC-009](#uc-009) | [US-009](#us-009) | [TC-009](../testing/test-cases.md#tc-009) |
| FR-010 | BR-003, BR-010, BR-013, BR-015, BR-016 | [UC-010](#uc-010) | [US-010](#us-010) | [TC-010](../testing/test-cases.md#tc-010) |
| FR-011 | BR-003, BR-005, BR-006, BR-007, BR-008, BR-010, BR-013, BR-014, BR-015, BR-016 | [UC-011](#uc-011) | [US-011](#us-011) | [TC-011](../testing/test-cases.md#tc-011) |
| FR-012 | BR-010, BR-016 | [UC-012](#uc-012) | [US-012](#us-012) | [TC-012](../testing/test-cases.md#tc-012) |
| FR-013 | BR-010, BR-012 | [UC-013](#uc-013) | [US-013](#us-013) | [TC-013](../testing/test-cases.md#tc-013) |
| FR-014 | BR-010, BR-016 | [UC-014](#uc-014) | [US-014](#us-014) | [TC-014](../testing/test-cases.md#tc-014) |
| FR-015 | BR-001 đến BR-005, BR-010 | UC-003/006/007 | US-003/006/007 | [BC-01 đến BC-12](../testing/test-cases.md#phase-131) |
| FR-016 | BR-002 đến BR-005, BR-010 | UC-006/007 | US-006/007 | [IM-01 đến IM-17](../testing/test-cases.md#phase-131) |

| NFR | FR liên quan | Xác minh dự kiến |
| --- | --- | --- |
| NFR-001 | FR-001 đến FR-014 | [TN-001](../testing/test-cases.md#tn-001) |
| NFR-002 | FR-001, FR-002, FR-012, FR-014 | [TN-002](../testing/test-cases.md#tn-002) |
| NFR-003 | FR-003, FR-006, FR-007, FR-011 | [TN-003](../testing/test-cases.md#tn-003) |
| NFR-004 | FR-005, FR-008 | [TN-004](../testing/test-cases.md#tn-004) |
| NFR-005 | FR-001 đến FR-014 | [TN-005](../testing/test-cases.md#tn-005) |
| NFR-006 | FR-006, FR-007, FR-011, FR-012 | [TN-006](../testing/test-cases.md#tn-006) |
| NFR-007 | FR-001 đến FR-012 | [TN-007](../testing/test-cases.md#tn-007) |

| Yêu cầu bổ trợ | Cách đối chiếu |
| --- | --- |
| IF-001, IF-002 | Trong từng TC, đối chiếu thao tác trên SPA với mục 11 và phản hồi HTTP với mục 9. Thử gọi trực tiếp khi thiếu quyền theo TN-001. |
| IF-003, IF-004, CON-001 | TN-006 kiểm tra health và tài liệu API theo profile. TN-005 đối chiếu kiến trúc, công nghệ và phạm vi tích hợp. TN-007 đối chiếu lộ trình. |
| DR-001, DR-002 | TC-001 đến TC-004, TC-009 và TN-002 kiểm tra tài khoản, danh mục và tham chiếu. |
| DR-003 đến DR-005 | TC-005 đến TC-008, TC-010, TC-011 và TN-003 đối chiếu dữ liệu trước và sau giao dịch. |
| DR-006 | TC-012 kiểm tra dữ liệu audit và TC-014 kiểm tra truy vấn nếu làm P1. |
| MVP-001 đến MVP-004 | TN-007 tổng hợp bằng chứng theo mục 19, ghi riêng kết quả P1 nếu triển khai. |

## 18. Assumptions and Open Questions

Giả định để lập kế hoạch gồm đơn vị cơ sở cho mỗi SKU và PO duyệt một cấp, một kho nhận. Các giả định và chi tiết triển khai cần xác nhận theo các OQ tương ứng.

Các lựa chọn dưới đây là đề xuất. Chốt các mục P0 trước khi thiết kế hoặc triển khai hạng mục tương ứng. Những ràng buộc BR-001 đến BR-014 là đầu vào đã chốt.

| Mã | Cần xác nhận | Đề xuất hiện tại | Người xác nhận | Ảnh hưởng |
| --- | --- | --- | --- | --- |
| OQ-001 | Có duyệt toàn bộ ma trận mục 11, gồm quyền danh mục và quyền nhận PO của STAFF? ADMIN có được thao tác kho hay chỉ quản trị? STAFF được tự ghi sổ? Ai xem lịch sử? Cơ chế phiên và thời điểm thu hồi quyền? | Dùng ma trận dự thảo, áp dụng quyền mới khi ra quyết định cho yêu cầu tiếp theo. Chọn cơ chế phiên khi thiết kế auth, kèm cách đăng xuất và CSRF phù hợp. | Product Owner, vận hành kho, Solution Architect | Mục 11, FR-001 đến FR-014, NFR-001, NFR-002 |
| OQ-002 | SKU có phân biệt hoa thường, bỏ khoảng trắng hay cho sửa mã sau giao dịch? Đơn vị chuẩn và giới hạn số lượng là gì? | Chuẩn hóa mã trước khi so trùng. Dùng một đơn vị cơ sở cho mỗi SKU và số nguyên dương cho dòng giao dịch. | Product Owner, quản lý danh mục | BR-001, BR-003, FR-003, NFR-003 |
| OQ-003 | Ngưỡng là theo SKU hay kho–SKU, ai được sửa, chưa khai báo hiển thị gì? Cặp kho–SKU chưa có giao dịch có xuất hiện với tồn 0 và được xét cảnh báo không? | Ngưỡng theo kho–SKU. Hiển thị trạng thái chưa cấu hình riêng, cảnh báo trong danh sách tồn và tổng hợp ở dashboard P1. | Product Owner, quản lý kho | BR-012, FR-005, FR-013 |
| OQ-004 · Chốt | Duyệt PO | MANAGER duyệt phải khác người lập và có quyền kho nhận. Một kho, một cấp duyệt. Không có nhánh hủy hoặc từ chối trong MVP. | Product Owner | BR-013–015, FR-010–011 |
| OQ-005 | API trả gì khi retry sau mất phản hồi? Cách nhận diện cùng một yêu cầu và xử lý khóa hoặc deadlock? | Dựa vào định danh chứng từ và kiểm tra trạng thái trong transaction. Chốt cách phản hồi replay, khóa đồng thời và retry ở thiết kế API/database. | Solution Architect, Product Owner | BR-006 đến BR-009, FR-006, FR-007, FR-011 |
| OQ-006 | Nếu ghi audit lỗi thì thao tác nguồn có được commit? Audit bắt buộc sự kiện nào, giữ bao lâu, xử lý sự kiện thất bại và quyền đọc thế nào? | P0 ghi thay đổi quyền, danh mục và chuyển trạng thái quan trọng. P1 tra cứu có lọc cho ADMIN. Dữ liệu lưu đủ truy vết và tránh secret. | Product Owner, quản trị hệ thống | BR-016, FR-012, FR-014, NFR-006 |
| OQ-007 | Danh mục đã sử dụng được ngừng hoạt động thế nào? Có được xóa bản ghi chưa tham chiếu? | Từ chối mọi xóa đã có giao dịch. Xác nhận tác động của ngừng hoạt động tới DRAFT và chứng từ trước khi mở thao tác này. | Product Owner, vận hành kho | BR-011, FR-003, FR-004, FR-009 |
| OQ-008 | Chốt ưu tiên P0/P1, chỉ số dashboard, bộ dữ liệu và mục tiêu tải nào cho nghiệm thu sáu tuần? Chốt cấu hình máy, tỷ lệ lỗi cho phép, cách đếm cùng SKU ở nhiều kho và mốc thời gian lọc? | Ưu tiên cảnh báo tại màn hình tồn và audit cơ bản. Phase 5.1 mở rộng chỉ số theo API-034. Đếm SKU khác nhau trong phạm vi, đếm phiếu theo header POSTED và phân ngày theo UTC+7. Dùng tải tham chiếu tại NFR-004 để thảo luận. | Product Owner, Solution Architect | FR-005, FR-012 đến FR-014, NFR-004 |
| OQ-009 · Chốt | Dòng chứng từ | PO có ít nhất một dòng và mỗi SKU chỉ xuất hiện một lần. API trả 422 khi trùng. Phiếu trực tiếp giữ quy tắc tuần 3, gộp SKU, cho lưu nháp rỗng và cấm ghi sổ khi rỗng. | Product Owner | FR-006–007, FR-010–011 |

**Phân loại để chốt quyết định**

- Phạm vi và năng lực sáu tuần thuộc OQ-008. Cần đối chiếu 12 FR P0 với nguồn lực và thời gian kiểm thử trước khi cam kết.
- Quyền, dữ liệu và vận hành thuộc OQ-001 đến OQ-003, OQ-006 và OQ-007.
- Thiết kế kỹ thuật gồm phiên và CSRF tại OQ-001, xử lý đồng thời tại OQ-005, tính nhất quán audit tại OQ-006 và môi trường đo tại OQ-008. Nhóm kỹ thuật đối chiếu với các quyết định nghiệp vụ tương ứng.

## 19. MVP Acceptance Criteria

- MVP-001 · Demo luồng P0 từ xác thực, phân quyền và danh mục đến nhập/xuất, tra cứu tồn và movement, duyệt/nhận PO và ghi audit theo phạm vi đã xác nhận.
- MVP-002 · Có bằng chứng từ chối chéo kho, rollback phiếu nhiều dòng, ghi sổ/nhận hàng lặp và xuất đồng thời. Đối chiếu tồn, movement và trạng thái chứng từ.
- MVP-003 · Đối chiếu tiêu chí US, phương pháp xác minh NFR và bằng chứng theo [Test Plan](../testing/test-plan.md). Rà lại các tiêu chí dự kiến theo quyết định OQ, gồm ưu tiên và mục tiêu tải tại OQ-008.
- MVP-004 · Nếu triển khai P1, nghiệm thu dashboard và tra cứu audit theo US-013 và US-014. Kiểm tra sự kiện audit đã lưu cho P0 độc lập với giao diện tra cứu P1.

## 20. Đầu vào phiếu trực tiếp · Phase 1.3.1

- FR-015 mở rộng UC-003/006/007. Không tự cấp mã thương mại. SKU không có mã vạch vẫn dùng được qua mã SKU. Khi đã chọn kho hợp lệ, mỗi Enter trong ô quét thêm đúng 1 vào SKU khớp. Xóa ô, giữ focus và báo kết quả, kể cả khi không tìm thấy mã.
- FR-016 nhận CSV UTF-8 có hoặc không có BOM và trang đầu XLSX. Tối đa 5 MiB và 5.000 dòng dữ liệu theo cấu hình mock. Tiêu đề gồm quantity và ít nhất một trong sku, barcode. Nếu có cả hai giá trị, phải khớp một SKU. Hiển thị số dòng gốc, lỗi, nhóm trùng và tổng theo đơn vị. Hủy hoặc có lỗi thì giữ nguyên phiếu.
- Ba cách dùng chung một dòng cho mỗi SKU trên DRAFT trực tiếp. Xác nhận một lần phải kiểm tra lại phạm vi kho, trạng thái, danh mục, số nguyên dương và tổng xuất gồm cả dòng cũ. Từ chối toàn bộ khi lỗi. Không thay đổi tồn, không sinh movement. POSTED và mọi trạng thái khác DRAFT đều bị chặn, kể cả dữ liệu CANCELLED từ ngoài. Không bổ sung chuyển trạng thái hủy.
- Ma trận quyền mục 11 giữ nguyên. OQ-009 giữ DRAFT trực tiếp rỗng và từ chối SKU lặp trên PO. BR-002 đến BR-009 tiếp tục áp dụng khi backend ghi sổ.
