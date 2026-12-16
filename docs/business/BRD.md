# BRD · SupplyFlow

**SF-001 · Rà soát ngày 12/12/2026.** Các mục tiêu BG liên kết với [ma trận truy vết trong SRS](SRS.md#17-requirements-traceability-matrix). Bằng chứng dưới đây là kết quả cần kiểm tra khi nghiệm thu sản phẩm.

## Bối cảnh và mục tiêu

Doanh nghiệp vừa và nhỏ cần biết hàng đang ở kho nào, còn bao nhiêu và thay đổi do chứng từ nào. SupplyFlow thống nhất thao tác nhập, xuất và nhận đơn mua trong một hệ thống để có thể đối chiếu tồn và truy ngược trách nhiệm.

| Mã | Mục tiêu | Bằng chứng nghiệm thu |
| --- | --- | --- |
| BG-001 | Tồn kho phản ánh giao dịch đã ghi sổ | Demo nhập và xuất, so sánh tồn và movement từ cùng bộ dữ liệu qua US-005 đến US-008. |
| BG-002 | Tồn an toàn khi xử lý lỗi và đồng thời | Kiểm thử phiếu nhiều dòng thất bại, lặp yêu cầu và hai lệnh xuất tranh cùng tồn theo BR-006 đến BR-009. |
| BG-003 | Người dùng thao tác đúng phạm vi | Kiểm thử một tài khoản có quyền kho A thử đọc và ghi kho B theo BR-010. |
| BG-004 | Mua hàng có phê duyệt và truy vết | Duyệt PO, nhận toàn bộ một lần và truy từ PO đến phiếu nhập, movement và sự kiện audit theo phạm vi chờ xác nhận tại OQ-006 qua US-010 đến US-012. |

## Đối tượng sử dụng

| Vai trò | Trách nhiệm đã xác định |
| --- | --- |
| ADMIN | Quản trị hệ thống, tài khoản và quyền. |
| MANAGER | Quản lý nghiệp vụ trong kho được cấp quyền. |
| STAFF | Thực hiện nhập, xuất và tra cứu tồn trong kho được phân công. |

## Phạm vi và trách nhiệm hệ thống

Mốc MVP là sáu tuần. [SRS mục 3](SRS.md#3-purpose-and-scope) quy định giới hạn phạm vi, gồm việc loại trừ nhận PO từng phần, chuyển kho và đảo phiếu đã ghi sổ. SRS là nguồn chính cho hành vi phần mềm và tiêu chí nghiệm thu.

Theo đề xuất OQ-008, P0 gồm xác thực, người dùng, danh mục, nghiệp vụ kho, cảnh báo tồn thấp, mua hàng và ghi audit. Dashboard và tra cứu audit thuộc P1, chỉ thực hiện khi P0 đạt và còn thời gian. Quyền chi tiết của ba vai trò, gồm quyền quản trị danh mục và duyệt PO, chờ xác nhận theo SRS mục 11 và 18.

Product Owner xác nhận phạm vi, quyền và câu hỏi mở. Đại diện vận hành kho xác nhận tình huống kiểm thử nhập, xuất và nhận hàng. Đại diện mua hàng và quản lý danh mục xác nhận quy trình PO và chính sách danh mục. Nhóm kỹ thuật đối chiếu NFR và bằng chứng nghiệm thu trước khi bàn giao.

## Nhập hàng hóa vào phiếu nhanh hơn · Phase 1.3.1

Product Owner duyệt quét mã vạch và nhập danh sách Excel/CSV để giảm thời gian gõ từng dòng và sai sót khi nhập, xuất kho. Nhân viên có thể phối hợp với nhập tay, rà soát số lượng gộp và sửa lỗi trước khi lưu nháp. Đối chiếu thời gian lập cùng một phiếu và số dòng phải sửa với cách nhập tay khi thử nghiệm vận hành. Chưa có số liệu thực địa.
