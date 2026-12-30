# SupplyFlow UI · REST tuần 3 và preview Phase 1.3.1

Mặc định dùng REST cho login, logout, Product, SKU, Warehouse, User, tồn kho, phiếu nhập/xuất và biến động. MANAGER và STAFF dùng các kho được cấp. Ghi sổ chỉ khả dụng với bản nháp đã lưu, có dòng và không còn thay đổi. Xem [QA REST](../docs/testing/test-plan.md#qa-tuần-3). Xem [hướng dẫn](../README.md#chạy-week-2-trên-windows). Các bước demo và QA mock dưới đây chỉ áp dụng khi khởi động Vite với VITE_DATA_MODE=preview.

Từ thư mục `frontend`, chạy `npm run dev` và mở [trang đăng nhập](http://localhost:5173/login). Dùng `trung.nguyen` và một chuỗi thử bất kỳ có ít nhất một ký tự khác khoảng trắng. Không nhập mật khẩu thật.

Bản xem thử dùng dữ liệu mô phỏng cho cả đăng nhập và dashboard. Cờ trong sessionStorage chỉ duy trì điều hướng trong tab, không có giá trị xác thực. Không dùng bản này để bảo vệ dữ liệu. Dashboard REST dùng API-034 cho ADMIN và MANAGER. Các số liệu mẫu chỉ thuộc preview. Backend xác thực và giới hạn quyền theo kho. Không lưu JWT vào sessionStorage.

## Đối chiếu [SupplyFlow Enterprise WMS](https://stitch.withgoogle.com/projects/589103091795619021)

Project ID `589103091795619021`. Đã triển khai đăng nhập, tổng quan, Product & SKU, kho hàng, người dùng, tồn kho, lịch sử biến động và nhập liệu DRAFT tại /stock/in và /stock/out. Các route nghiệp vụ khác chỉ có điều hướng và tiêu đề. Giữ đường dẫn cũ `/settings`.

| Màn hình              | Screen ID                   | Route              |
| --------------------- | --------------------------- | ------------------ |
| 01. Đăng nhập         | `node_7972645795585832473`  | `/login`           |
| 02. Tổng quan         | `node_9515855499804341562`  | `/dashboard`       |
| 03. Sản phẩm & SKU    | `node_12864581189374223487` | `/products`        |
| 04. Quản lý Kho hàng  | `node_3552667159088590903`  | `/warehouses`      |
| 05. Quản lý Tồn kho   | `node_15815645288684404280` | `/inventory`       |
| 06. Nhập kho          | `node_16417904151354754991` | `/stock/in`        |
| 07. Xuất kho          | `node_16417904151354754740` | `/stock/out`       |
| 08. Lịch sử Tồn kho   | `node_16417904151354753868` | `/stock/movements` |
| 09. Nhà cung cấp      | `node_16906009968905243590` | `/suppliers`       |
| 10. Đơn mua hàng      | `node_1534531189967345553`  | `/purchase-orders` |
| 11. Người dùng        | `node_590204490760528300`   | `/users`           |
| 12. Nhật ký hoạt động | `node_13357710150964391094` | `/audit-logs`      |

Stitch cung cấp HTML và CSS với ảnh JPEG nhúng trong trang đăng nhập. Bản tham chiếu dựng bằng Chrome từ HTML vì MCP trả trường screenshot rỗng. Font Inter, Spline Sans Mono và nhóm biểu tượng Material Symbols Outlined dùng tại chỗ. Token Tailwind trong `src/styles.css` giữ sidebar 240 px, header 64 px, lề desktop 24 px và màu chính `#2563EB`.

## Kiểm tra nhanh

- Thử gửi biểu mẫu trống, bật hiện mật khẩu, nhập sai tên, đăng nhập và đăng xuất. Mật khẩu mặc định để trống.
- Đổi kho ở header hoặc dashboard. Hai ô chọn dùng chung phạm vi. Kho TP.HCM có 7 SKU dưới ngưỡng và hai dòng cảnh báo mẫu.
- Chọn 30 ngày ở kho TP.HCM để xem 730 phiếu đã ghi sổ. Bấm tiêu đề thẻ thứ tư để đổi giữa kỳ đã chọn và hôm nay. Theo FR-013, kỳ chỉ lọc phiếu POSTED. Biểu đồ bảy ngày có bộ lọc đơn vị riêng.
- API-034 chỉ trả số SKU dưới ngưỡng và số phiếu đã ghi sổ theo kho. Các chỉ số khác, tổng hợp liên kho và biểu đồ chỉ minh họa Stitch. ADMIN xem tổng hợp. Dùng MANAGER để xem chi tiết biến động, cảnh báo và các liên kết thao tác kho. Không suy ra quyền xem chi tiết từ quyền xem dashboard.
- Kiểm tra menu thu gọn, menu điện thoại, thông tin tài khoản và các liên kết nhanh. Màn hình nhỏ dùng bố cục một cột, cho phép cuộn ngang trong bảng và biểu đồ.

## Phase 1.3 · Tra cứu tồn kho

Phần đọc của tuần 3 trong [roadmap](../docs/roadmap.md) dùng [SRS](../docs/business/SRS.md) và [API](../docs/design/api.md). Không ghi sổ, điều chỉnh, tạo phiếu, sửa ngưỡng hoặc xử lý PO.

| Trang                                            | Yêu cầu và quy tắc                     | API đọc                                                                                                   |
| ------------------------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [Tồn kho](http://localhost:5173/inventory)       | FR-005, BR-002, BR-010, BR-012         | API-017 GET `/inventory-balances`, API-008/011/014 cho danh mục                                           |
| [Lịch sử](http://localhost:5173/stock/movements) | FR-008, BR-004, BR-005, BR-007, BR-010 | API-023 GET `/stock-movements`, API-020 GET `/stock-documents/{id}`                                       |
| [Tổng quan](http://localhost:5173/dashboard)     | FR-013, BR-010, BR-012                 | API-034 GET `/dashboards` là hợp đồng đích. Bản xem thử tính tổng hợp từ cùng dữ liệu với hai trang trên. |

### Kiểm tra nhanh

1. Đăng nhập `tuan.tm` bằng chuỗi thử. Tài khoản này có 2 kho với 1.186 cặp kho–SKU và 11 cảnh báo. Chọn TP.HCM ở Header để xem 765 cặp và 7 cảnh báo. Đổi kho trong trang để kiểm tra Header.
2. Tìm `SKU-CTN-4030`, bấm mã và mở lịch sử. Tồn 1.240 thùng gồm 790 thùng ban đầu và 450 thùng nhập ngày 14/12/2026. Chọn cùng ngày bắt đầu và kết thúc để xem riêng lần nhập thứ hai. Bấm **Xem** để đối chiếu dòng phiếu nguồn.
3. Trên Dashboard, chọn **Xem tồn dưới ngưỡng** để xem toàn bộ cảnh báo trong phạm vi đã chọn. Bảng xem trước chỉ hiển thị tối đa hai cảnh báo mỗi kho và bốn dòng tổng cộng.
4. Thử `bao.pq` cho kho TP.HCM, `huy.tran` cho phạm vi rỗng và `trung.nguyen` cho tổng hợp. ADMIN truy cập trực tiếp hai trang chi tiết sẽ nhận 403. STAFF không có Dashboard.

### Dữ liệu và giới hạn

- Dữ liệu mô phỏng cố định tại 14/12/2026. `src/mocks/ledger.ts` dùng ID danh mục để dựng phiếu POSTED và các dòng nguồn. `src/features/inventory/stock.ts` tính tồn theo cặp kho–SKU từ các dòng này. Không ghi bản sao tồn vào sessionStorage. SKU mới tạo chưa có giao dịch không tự sinh dòng tồn.
- Cảnh báo chỉ khi tồn nhỏ hơn ngưỡng. Với ngưỡng null, hiển thị **Chưa cấu hình** và không cộng cảnh báo. Ngưỡng là dữ liệu mẫu theo đề xuất OQ-003. Tên kho và sản phẩm lấy từ danh mục hiện tại. SKU có lịch sử bị khóa sửa mã và ĐVT trong mock theo OQ-002.
- Hiển thị ngày theo UTC+7. Ngày kết thúc được tính trọn ngày, tương đương khoảng UTC từ đầu ngày bắt đầu đến trước đầu ngày kế tiếp. Các chỉ số kỳ chỉ đếm một lần mỗi phiếu. Tổng hợp mẫu đếm cảnh báo theo cặp kho–SKU. Quy tắc liên kho và kỳ báo cáo còn phụ thuộc OQ-008.
- Hai trang chỉ đọc. DTO Movement không có người thực hiện hoặc tồn sau giao dịch. Loại dùng IN/OUT. Mã PO nếu có chỉ xuất hiện trong chi tiết nguồn. Tồn khả dụng là onHand, không tự trừ số giữ chỗ. Số liệu nghiệp vụ mẫu và tên biến thể có thể khác Stitch.
- `src/api/inventory.ts` định nghĩa DTO và adapter Axios. Mock kiểm tra vai trò và giới hạn kho trước khi lọc, đếm và phân trang. UI đọc các trang trong phạm vi để nối danh mục, tìm lần biến động gần nhất và lọc cục bộ. Cần đánh giá chi phí và tính nhất quán snapshot khi tích hợp dữ liệu thực. Chưa kiểm thử backend, transaction hoặc ghi đồng thời.
- Chạy [bộ kiểm tra tồn kho](http://localhost:5173/qa/index.html?page=inventory&w=1440) trong tab riêng chưa đăng nhập. Thay `page` bằng `inventory`, `history`, `scope`, `ledger` hoặc `stockErrors`. Bốn giá trị `w` là 1440, 768, 390 và 320. Chạy thêm năm bộ Phase 1.2 bên dưới để kiểm tra hồi quy.

## Phase 1.2 · Dữ liệu danh mục

Dùng `npm run dev` khi chưa có Vite của dự án chạy trên cổng 5173. Không khởi động thêm server nếu đã có. Dùng chuỗi thử khác rỗng tại ô mật khẩu. Không nhập thông tin thật. Tài khoản tạo mới chỉ dùng trong mô phỏng.

| Tài khoản mẫu | Vai trò | Phạm vi ban đầu                                         |
| ------------- | ------- | ------------------------------------------------------- |
| trung.nguyen  | ADMIN   | Quản trị danh mục, kho và tài khoản. Dashboard tổng hợp |
| tuan.tm       | MANAGER | TP.HCM, Hà Nội                                          |
| nhung.lth     | MANAGER | Hà Nội                                                  |
| bao.pq        | STAFF   | TP.HCM, không có Dashboard                              |
| huy.tran      | STAFF   | Chưa được gán kho                                       |
| dung.hv       | STAFF   | Bị khóa                                                 |

- `/products` dùng API-007 đến API-012. Chọn tên sản phẩm để xem các SKU. Tạo, đổi tên, tìm theo tên, ID hoặc mã SKU và lọc đơn vị. Bấm mã SKU để xem chi tiết. SKU đã giao dịch giữ nguyên mã và đơn vị. Không có thao tác tồn kho. Dữ liệu đầu gồm 42 sản phẩm và 1.428 SKU, phần ngoài mẫu Stitch được sinh để kiểm tra phân trang.
- `/warehouses` dùng API-013 đến API-016. Chọn tên kho để xem chi tiết. ADMIN có thể tạo hoặc đổi tên. Kho Cần Thơ là ví dụ ngừng hoạt động chỉ đọc. Header và Dashboard chỉ liệt kê kho đang hoạt động trong phạm vi. Kho mới có ID do mock cấp và số liệu vận hành bằng 0.
- `/users` dùng API-003 đến API-006. ADMIN tạo tài khoản, chọn vai trò và tập kho. Chọn **Phân quyền** để thay quyền, khóa hoặc mở khóa rồi xác nhận. Username giữ nguyên. Không tạo, đọc hoặc lưu mật khẩu trong dữ liệu mẫu.
- MANAGER và STAFF chỉ đọc danh mục sản phẩm chung và kho được giao. Việc ẩn menu, chặn URL và kiểm tra mock service chỉ hỗ trợ phát triển. Backend phải xác thực và kiểm tra quyền trong mỗi request. Thay đổi quyền cá nhân có thể khiến người thao tác mất quyền ngay sau khi xác nhận.

### Phạm vi hợp đồng

Product có id (UUID), productCode, name và version. Cả REST và Preview hiển thị mã như SP-00001 ở danh sách và chi tiết. Có thể tìm mã trong ô tìm sản phẩm. Mã được cấp tự động và giữ nguyên khi đổi tên. Sidebar hiển thị Dữ liệu REST hoặc Dữ liệu mô phỏng theo nguồn đang dùng. Warehouse trả về warehouseCode, regionCode, address và active bên cạnh id, name, version. SKU có productId, code, barcode tùy chọn và unit ngoài id, version. ADMIN nhập khu vực lúc tạo, có thể sửa địa chỉ và xác nhận kho hoạt động. Địa chỉ thiếu hiển thị “Chưa cập nhật”, trạng thái thiếu hiển thị “Chưa xác nhận”. Không có trường họ tên trong User. Không đặt độ dài tối đa hoặc ràng buộc trùng tên ngoài hợp đồng. Không có API xóa hoặc ngừng hoạt động Product, SKU, Warehouse. OQ-007 còn mở. Dùng trim và viết hoa mã SKU trước khi so trùng toàn hệ thống, khóa sửa mã và đơn vị đã giao dịch theo đề xuất OQ-002. Đây là giả định của mock.

`src/api/catalog.ts` định nghĩa DTO và Axios, `src/api/master.ts` chọn adapter. Bản demo chọn preview. Khi có phiên thật, tạo adapter với `masterServices({ mode: 'rest', session })`, nối vòng đời phiên, xử lý hết hạn và nguồn dữ liệu Dashboard/Header với backend. REST tạo User cần password theo NewUser. Không chuyển sang mock khi REST thất bại. Danh sách lấy từng trang tối đa 100 theo hợp đồng, sau đó tìm kiếm và phân trang hiển thị trên snapshot phía client vì API chưa hỗ trợ lọc tên. Cần đánh giá lại chi phí khi danh mục lớn.

### Dữ liệu và kiểm thử trên Vite

Trong development, trạng thái mock nằm trong sessionStorage của tab tại `supplyflow.master.v1` và `supplyflow.preview`. Đăng xuất rồi đăng nhập lại trong cùng tab để kiểm tra quyền đã cấp. Dùng tab độc lập mới để quay về dữ liệu gốc. Không đồng bộ giữa các tab. Có thể đặt `sessionStorage.setItem('sf.fault','503')` trong DevTools rồi tải lại trang danh mục. Gỡ bằng `sessionStorage.removeItem('sf.fault')` rồi chọn **Thử lại**. Có thể thử 401, 403, 409, 422. Mock trì hoãn phản hồi đầu để quan sát loading.

Mở [bộ kiểm tra Product](http://localhost:5173/qa/index.html?page=products&w=1440) trong tab riêng chưa có phiên. Thay `page` bằng `products`, `warehouses`, `users`, `regression` hoặc `errors` và `w` bằng 1440, 768, 390 hoặc 320. Đọc PASS hoặc FAIL ở đầu trang. Bộ kiểm tra dùng iframe cùng origin, dữ liệu mới và thao tác trực tiếp trên giao diện. Một số kiểm tra gọi mock service trong iframe để xác minh quyền, phiên bản và xung đột. Chỉ chạy trên dev với adapter preview. Các kiểm tra dùng thời gian chờ cố định, có thể cần chạy lại khi máy chậm.

Kiểm tra tĩnh bằng `node_modules/.bin/tsc.cmd --noEmit`, `npm run lint`, `npm run format:check` và `git diff --check`. Tuân thủ điều kiện dung lượng của AGENTS.md trước khi chạy `npm run build`. Chưa kiểm chứng API thật, phân quyền production, transaction PostgreSQL hay build production trong Phase 1.2.

## Phase 1.3.1 · Nhập liệu nhanh

1. Dùng Vite dev. Với tài khoản demo `trung.nguyen`, mở Sản phẩm và SKU, chọn sửa `SKU-CTN-4030`, điền mã thử `00017` và lưu. Mã thử nội bộ này không phải EAN/UPC. Đăng xuất trong cùng tab.
2. Đăng nhập `tuan.tm`, chọn Nhập kho hoặc Xuất kho và Kho Tổng TP.HCM. Thêm thủ công mã SKU hoặc chọn Quét mã vạch, nhập `00017` rồi Enter. Mỗi lần thành công tăng một đơn vị. Có thể thay bằng máy USB gửi phím và Enter.
3. Chọn Import Excel/CSV, tải [XLSX](public/templates/supplyflow.xlsx) hoặc [CSV](public/templates/supplyflow.csv), kéo thả hoặc chọn tệp. Mẫu dùng hai SKU có tồn ở TP.HCM. Dùng cột `sku` hoặc `barcode` dạng văn bản và `quantity` nguyên dương. Nếu điền cả hai mã phải cùng SKU. Chỉ đọc sheet đầu, CSV phân cách bằng dấu phẩy. Không dùng công thức.
4. Xem trước rồi xác nhận. Sửa số lượng bằng Enter hoặc rời ô, xóa dòng nếu cần. Lưu nháp trước khi rời trang. Chọn lại từ Mở bản nháp cùng tài khoản, cùng tab và hướng. Chỉ ghi dữ liệu mock trong tab. Chưa có ghi sổ.
5. Giới hạn cấu hình ở `src/features/stockInput/files.ts`. Mock dùng số nguyên an toàn JavaScript, tối đa 5 MiB, 5.000 dòng, 512 mục ZIP và 16 MiB XML được chọn. Dùng `node qa/templates.mjs` để tái tạo mẫu.

Kiểm thử với một Vite đang chạy. Cần Playwright Core và Chromium có sẵn ngoài dự án. Đặt NODE_PATH tới thư mục node_modules chứa playwright-core, CHROME tới tệp thực thi nếu cần, SF_URL mặc định http://127.0.0.1:5173. Chạy `node qa/check-input.mjs` từ frontend. Xem [ma trận ca kiểm thử](../docs/testing/test-cases.md#phase-131).

## Thử quét mã vạch

Trong dữ liệu mock, mở chi tiết SKU-CTN-4030 để tải nhãn Code 39 (SVG).
Chọn kho trên phiếu nhập hoặc xuất, nhập `SF-CTN-4030` vào ô quét rồi nhấn Enter
để mô phỏng máy quét. Mỗi lần quét hợp lệ tăng số lượng thêm một.
Nhãn dùng giá trị mã vạch đã lưu và chỉ hỗ trợ bộ ký tự Code 39 cơ bản.
