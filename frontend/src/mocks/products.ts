import type { ProductService, SkuService } from '../api/catalog'
import { previewCode } from './catalog'
import {
  authorize,
  commit,
  forUpdate,
  ledger,
  paginate,
  Problem,
  replace,
  required,
  snapshot,
} from './store'
let nextCode = 1
export const products: ProductService = {
  async list(params) {
    await authorize()
    const code = params.productCode?.trim().toUpperCase()
    const rows = snapshot().products
    return paginate(
      code ? rows.filter((p) => p.productCode === code) : rows,
      params,
    )
  },
  async create(body) {
    await authorize(true)
    const name = required(body.name, 'name')
    const used = new Set(snapshot().products.map((p) => p.productCode))
    while (used.has(previewCode(nextCode))) nextCode++
    const row = {
      id: crypto.randomUUID(),
      productCode: previewCode(nextCode++),
      version: 0,
      name,
    }
    commit({ products: [...snapshot().products, row] })
    return { ...row }
  },
  async update(id, body) {
    await authorize(true)
    const rows = snapshot().products
    const old = forUpdate(rows, id, body.version)
    const row = {
      id,
      productCode: old.productCode,
      name: required(body.name, 'name'),
      version: old.version + 1,
    }
    commit({ products: replace(rows, row) })
    return { ...row }
  },
}
function fields(
  input: { code: string; unit: string; barcode?: string | null },
  id?: string,
) {
  const code = required(input.code, 'code').toUpperCase()
  const unit = required(input.unit, 'unit')
  if (snapshot().skus.some((s) => s.id !== id && s.code === code))
    throw new Problem(409, 'Mã SKU đã tồn tại.', 'code')
  if (input.barcode != null && typeof input.barcode !== 'string')
    throw new Problem(422, 'Mã vạch phải là chuỗi.', 'barcode')
  const barcode =
    input.barcode === undefined
      ? snapshot().skus.find((s) => s.id === id)?.barcode
      : input.barcode?.trim() || null
  if (
    barcode &&
    snapshot().skus.some((s) => s.id !== id && s.barcode === barcode)
  )
    throw new Problem(409, 'Mã vạch đã tồn tại.', 'barcode')
  return { code, unit, barcode }
}
export const skus: SkuService = {
  async list({ productId, code, barcode, ...params }) {
    await authorize(false, params.page === 0)
    return paginate(
      snapshot().skus.filter(
        (s) =>
          (!productId || s.productId === productId) &&
          (barcode === undefined || s.barcode === barcode.trim()) &&
          (!code || s.code === code.trim().toUpperCase()),
      ),
      params,
    )
  },
  async create(body) {
    await authorize(true)
    if (!snapshot().products.some((p) => p.id === body.productId))
      throw new Problem(422, 'Sản phẩm không hợp lệ.')
    const row = {
      id: crypto.randomUUID(),
      version: 0,
      productId: body.productId,
      ...fields(body),
    }
    commit({ skus: [...snapshot().skus, row] })
    return { ...row }
  },
  async update(id, body) {
    await authorize(true)
    const rows = snapshot().skus
    const old = forUpdate(rows, id, body.version)
    if (
      ledger.used.has(id) &&
      (old.code !== body.code || old.unit !== body.unit)
    )
      throw new Problem(409, 'SKU đã phát sinh giao dịch.')
    const row = { ...old, ...fields(body, id), version: old.version + 1 }
    commit({ skus: replace(rows, row) })
    return { ...row }
  },
}
