# SDD · SupplyFlow

**Trạng thái** Draft.

## Kiến trúc

Backend là một ứng dụng Spring Boot Modular Monolith. React sử dụng API qua proxy cùng origin trong Compose. PostgreSQL là cơ sở dữ liệu dùng chung về triển khai. Mỗi module sở hữu dữ liệu và hành vi nghiệp vụ của mình.

## Trách nhiệm các package

| Package | Trách nhiệm |
| --- | --- |
| auth | Xác thực, đăng nhập và vòng đời phiên hoặc token |
| user | Hồ sơ, tài khoản, vai trò và quyền |
| product | Danh mục sản phẩm và SKU |
| warehouse | Danh mục và thông tin kho |
| inventory | Số lượng tồn theo kho và SKU |
| stock | Phiếu nhập, xuất và lịch sử biến động |
| supplier | Hồ sơ nhà cung cấp |
| purchasing | Đơn mua hàng và trạng thái xử lý |
| dashboard | Chỉ số và truy vấn báo cáo |
| audit | Lịch sử thao tác |
| common | Thành phần kỹ thuật dùng chung, hiện có bộ xử lý lỗi HTTP |
| config | Cấu hình ứng dụng, security và OpenAPI |

Mỗi feature chia thành controller, service, repository, entity, DTO, mapper và exception khi cần. Service điều phối nghiệp vụ. Repository chỉ được module sở hữu sử dụng trực tiếp.

## Cần phân tích

Chốt hợp đồng giữa stock, inventory và purchasing, ranh giới transaction khi cập nhật kho, cách tích hợp audit và phương án xác thực. Xem [ADR 0001](../adr/0001-modular-monolith.md).

## Tích hợp nghiệp vụ dự kiến

`stock` điều phối ghi sổ phiếu và movement. `inventory` sở hữu tồn theo kho–SKU. `purchasing` sở hữu PO và điều phối nhận hàng qua hợp đồng công khai của `stock` và `inventory` trong cùng transaction. `dashboard` dùng hợp đồng đọc có kiểm tra phạm vi kho.

Đối chiếu ranh giới giao dịch với BR-007 đến BR-009 trong [SRS](../business/SRS.md#10-business-rules). Xem [Database Design](database.md) và [API Specification](api.md) cho thiết kế lưu trữ và giao diện HTTP.
