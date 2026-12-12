# ADR 0001 · Modular Monolith

**Trạng thái** Đã chấp nhận cho MVP.

**Bối cảnh** SupplyFlow có nhiều nhóm nghiệp vụ, một nhóm phát triển nhỏ và sáu tuần để xây MVP.

**Quyết định** Dùng một backend Spring Boot, package theo feature, một ứng dụng React và một PostgreSQL. Module sở hữu dữ liệu và công khai hợp đồng service khi cần tích hợp.

**Hệ quả** Có thể triển khai backend như một đơn vị và quản lý giao dịch nghiệp vụ qua PostgreSQL. Các thay đổi xuyên module cần review ranh giới và tránh phụ thuộc vòng.
