import type { Query } from '../api/catalog'
import type { InventoryService, Pair } from '../api/inventory'
import { actor, authorize, ledger, Problem, visibleWarehouses } from './store'

function pageOf<T>(rows: T[], { page, size }: Query) {
  if (
    !Number.isInteger(page) ||
    page < 0 ||
    !Number.isInteger(size) ||
    size < 1 ||
    size > 100
  )
    throw new Problem(422, 'Phân trang không hợp lệ.')
  return structuredClone({
    page,
    size,
    totalElements: rows.length,
    items: rows.slice(page * size, (page + 1) * size),
  })
}
function forbidden() {
  return new Problem(403, 'Không có quyền xem dữ liệu tồn kho này.')
}
async function scope(query: Partial<Pair>, delay: boolean) {
  const user = await authorize(false, delay)
  if (user.role !== 'MANAGER' && user.role !== 'STAFF') throw forbidden()
  const ids = new Set(visibleWarehouses(user).map((w) => w.id))
  if (query.warehouseId !== undefined && !ids.has(query.warehouseId))
    throw forbidden()
  return (row: Pick<Pair, 'warehouseId'> & Partial<Pair>) =>
    ids.has(row.warehouseId) &&
    (!query.warehouseId || row.warehouseId === query.warehouseId) &&
    (!query.skuId || row.skuId === query.skuId)
}
export const inventory: InventoryService = {
  async balances(query) {
    const allowed = await scope(query, query.page === 0)
    return pageOf(ledger.balances.filter(allowed), query)
  },
  async movements(query) {
    const allowed = await scope(query, query.page === 0)
    const from = query.from === undefined ? -Infinity : Date.parse(query.from)
    const to = query.to === undefined ? Infinity : Date.parse(query.to)
    if (!(from < to)) throw new Problem(422, 'Khoảng thời gian không hợp lệ.')
    return pageOf(
      ledger.movements.filter(
        (m) =>
          allowed(m) &&
          Date.parse(m.postedAt) >= from &&
          Date.parse(m.postedAt) < to,
      ),
      query,
    )
  },
  async source(id) {
    const allowed = await scope({}, true)
    const doc = ledger.documents.get(id)
    if (!doc || !allowed(doc)) throw forbidden()
    return structuredClone(doc)
  },
}
export function reference(id: string) {
  const user = actor()
  const doc = ledger.documents.get(id)
  if (
    !user ||
    user.role === 'ADMIN' ||
    !doc ||
    !user.warehouseIds.includes(doc.warehouseId)
  )
    throw forbidden()
  return ledger.references.get(id) ?? id
}
