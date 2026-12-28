import { isAxiosError } from 'axios'
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: string,
  ) {
    super(message)
  }
}
type ProblemBody = { code: string; errors?: { field: string; code: string }[] }
export function asProblem(error: unknown) {
  if (error instanceof Problem) return error
  if (!isAxiosError<ProblemBody>(error) || !error.response)
    return new Problem(
      500,
      'Không thể hoàn thành yêu cầu. Kiểm tra lại dữ liệu trước khi thử lại.',
    )
  const { status, data } = error.response
  if (data?.code === 'DUPLICATE_BARCODE')
    return new Problem(409, 'Mã vạch đã tồn tại.', 'barcode')
  if (data?.code === 'DUPLICATE_SKU')
    return new Problem(409, 'Mã SKU đã tồn tại.', 'code')
  if (data?.code === 'DUPLICATE_USERNAME')
    return new Problem(409, 'Tên đăng nhập đã tồn tại.', 'username')
  if (status === 401) return new Problem(401, 'Vui lòng đăng nhập lại.')
  if (status === 403) return new Problem(403, 'Không có quyền truy cập.')
  if (data?.code === 'INSUFFICIENT_STOCK')
    return new Problem(409, 'Không đủ tồn để ghi sổ phiếu.')
  if (data?.code === 'ALREADY_POSTED')
    return new Problem(409, 'Phiếu đã ghi sổ. Kiểm tra lịch sử kho.')
  if (status === 409)
    return new Problem(409, 'Xung đột dữ liệu. Tải lại trước khi tiếp tục.')
  const field = data?.errors?.[0]?.field
  if (status === 422)
    return new Problem(
      status,
      'Dữ liệu không hợp lệ.',
      field && ['code', 'name', 'unit', 'username'].includes(field)
        ? field
        : undefined,
    )
  return new Problem(status, 'Không thể hoàn thành yêu cầu.')
}
