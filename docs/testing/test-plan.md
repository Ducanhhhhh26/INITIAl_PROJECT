# Test Plan · SupplyFlow

**Trạng thái** Draft.

Phạm vi theo [SRS](../business/SRS.md#19-mvp-acceptance-criteria). Ưu tiên P0 theo đề xuất tại OQ-008. Bổ sung kiểm thử P1 khi các chức năng tương ứng được triển khai.

| Mức | Phương pháp | Bằng chứng dự kiến |
| --- | --- | --- |
| Unit | Kiểm tra quy tắc nghiệp vụ, biên số lượng, ngưỡng và chuyển trạng thái. | Kết quả kiểm thử theo BR và US. |
| Integration | Testcontainers PostgreSQL để kiểm tra Flyway, quyền runtime, ràng buộc dữ liệu, transaction, ghi lặp và xuất đồng thời. | Đối chiếu tồn, movement và chứng từ trước và sau. |
| API và demo | Xác thực, phân quyền, truy cập chéo kho, các luồng P0 và giao diện P1 nếu triển khai. | Phản hồi API và kết quả theo Given/When/Then. |
| Phi chức năng | Xác minh theo từng NFR, gồm tải tham chiếu sau khi chốt OQ-008. | Báo cáo CI, môi trường, dữ liệu và kết quả đo hoặc review. |

Dùng dữ liệu giả lập với ít nhất hai kho và tài khoản thuộc ba vai trò. Chuẩn bị dữ liệu cho thiếu tồn, lỗi dòng thứ hai và hai yêu cầu xuất dùng cùng cặp kho–SKU.

Trước nghiệm thu, xác nhận các OQ liên quan, kiểm tra kết quả build, lint và integration test trong CI, rồi ghi kết quả và lỗi còn mở theo mã ca trong [Test Cases](test-cases.md).
