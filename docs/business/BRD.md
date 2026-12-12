# BRD · SupplyFlow

## Bối cảnh và mục tiêu

Doanh nghiệp vừa và nhỏ cần biết hàng đang ở kho nào, còn bao nhiêu và thay đổi do chứng từ nào. SupplyFlow thống nhất thao tác nhập, xuất và nhận đơn mua trong một hệ thống để có thể đối chiếu tồn và truy ngược trách nhiệm.

| Mục tiêu | Bằng chứng nghiệm thu |
| --- | --- |
| Tồn kho phản ánh giao dịch đã ghi sổ | Demo nhập và xuất, so sánh tồn và movement từ cùng bộ dữ liệu qua US-006 đến US-008. |
| Tồn an toàn khi xử lý lỗi và đồng thời | Kiểm thử phiếu nhiều dòng thất bại, lặp yêu cầu và hai lệnh xuất tranh cùng tồn theo BR-006 đến BR-009. |
| Người dùng thao tác đúng phạm vi | Kiểm thử một tài khoản có quyền kho A thử đọc và ghi kho B theo BR-010. |
| Mua hàng có phê duyệt và truy vết | Duyệt PO, nhận toàn bộ một lần và truy từ PO đến phiếu nhập, movement và audit qua US-010 đến US-012. |

## Đối tượng sử dụng

| Vai trò | Trách nhiệm đã xác định |
| --- | --- |
| ADMIN | Quản trị hệ thống, tài khoản và quyền. |
| MANAGER | Quản lý nghiệp vụ trong kho được cấp quyền. |
| STAFF | Thực hiện nhập, xuất và tra cứu tồn trong kho được phân công. |

## Phạm vi và trách nhiệm hệ thống

MVP sáu tuần bao quát xác thực, người dùng, danh mục, quản lý kho, mua hàng, dashboard và audit. [SRS](SRS.md) quy định phạm vi phần mềm, thứ tự ưu tiên và tiêu chí nghiệm thu.

Product Owner xác nhận phạm vi, quyền và câu hỏi mở. Đại diện vận hành kho xác nhận tình huống kiểm thử nhập, xuất và nhận hàng. Nhóm kỹ thuật đối chiếu NFR và bằng chứng nghiệm thu trước khi bàn giao.
