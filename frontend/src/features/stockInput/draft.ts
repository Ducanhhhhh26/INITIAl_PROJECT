import type { StockDocument, Direction } from '../../api/inventory'
import type { Sku } from '../../api/catalog'
import {
  actor,
  snapshot,
  draftCode,
  ledger,
  commit,
  visibleWarehouses,
} from '../../mocks/store'

import type { Balance } from '../../api/inventory'
import type { Warehouse, Product } from '../../api/catalog'
export type RemoteData = {
  skus: Sku[]
  warehouses: Warehouse[]
  products: Product[]
  balances: Balance[]
  drafts: StockDocument[]
}
export type Draft = Omit<StockDocument, 'status'> & {
  remote?: RemoteData
  persisted?: boolean
  owner: string
  status: StockDocument['status'] | 'CANCELLED'
}
export type InputRow = {
  line: number
  sku?: string
  barcode?: string
  quantity: string
  error?: string
}
export function start(
  direction: Direction,
  warehouseId: string,
  remote?: RemoteData,
): Draft {
  return {
    id: crypto.randomUUID(),
    direction,
    warehouseId,
    remote,
    owner: remote ? '' : (actor()?.id ?? ''),
    version: 0,
    status: 'DRAFT',
    items: [],
    postedAt: null,
    purchaseOrderId: null,
  }
}
export const sites = () => visibleWarehouses().filter((w) => w.active !== false)
export function guard(doc: Draft) {
  if (doc.remote) {
    if (
      doc.status !== 'DRAFT' ||
      doc.purchaseOrderId ||
      !doc.remote.warehouses.some((w) => w.id === doc.warehouseId)
    )
      throw Error('Phiếu hoặc kho không hợp lệ.')
    return
  }
  const user = actor()
  if (
    !user ||
    user.id !== doc.owner ||
    !['MANAGER', 'STAFF'].includes(user.role)
  )
    throw Error('Không có quyền lập phiếu.')
  if (!doc.warehouseId) throw Error('Hãy chọn kho trước.')
  if (!sites().some((w) => w.id === doc.warehouseId))
    throw Error('Kho ngừng hoạt động hoặc ngoài phạm vi được cấp.')
  const saved = snapshot().drafts.find((d) => d.id === doc.id)
  if (
    doc.status !== 'DRAFT' ||
    doc.purchaseOrderId ||
    ledger.documents.has(doc.id) ||
    (saved &&
      (saved.status !== 'DRAFT' ||
        saved.owner !== user.id ||
        saved.direction !== doc.direction ||
        saved.warehouseId !== doc.warehouseId))
  )
    throw Error('Chỉ sửa được phiếu nháp trực tiếp.')
  if ((saved?.version ?? 0) !== doc.version)
    throw Error('Phiếu đã thay đổi. Hãy mở lại.')
  if (import.meta.env.DEV && Number(sessionStorage.getItem('sf.fault')))
    throw Error('Lỗi tra cứu. Vui lòng thử lại.')
}
export function available(warehouseId: string, remote?: RemoteData) {
  return new Map(
    (remote?.balances ?? ledger.balances)
      .filter((b) => b.warehouseId === warehouseId)
      .map((b) => [b.skuId, b.onHand]),
  )
}
function lookup(remote?: RemoteData) {
  const codes = new Map<string, Sku>(),
    bars = new Map<string, Sku | null>()
  for (const s of remote?.skus ?? snapshot().skus) {
    codes.set(s.code, s)
    if (s.barcode) bars.set(s.barcode, bars.has(s.barcode) ? null : s)
  }
  return (row: InputRow) => {
    const code = row.sku?.trim().toUpperCase(),
      bar = row.barcode?.trim()
    if (!code && !bar) throw Error('Thiếu mã SKU hoặc mã vạch.')
    const sku = code ? codes.get(code) : undefined,
      scanned = bar ? bars.get(bar) : undefined
    if (code && !sku) throw Error('Không tìm thấy SKU.')
    if (bar && !scanned)
      throw Error(
        scanned === null ? 'Mã vạch bị trùng.' : 'Không tìm thấy mã vạch.',
      )
    if (sku && scanned && sku.id !== scanned.id)
      throw Error('SKU và mã vạch không khớp.')
    return (sku ?? scanned)!
  }
}
export function amount(value: string) {
  const q = Number(value)
  if (!/^\d+$/.test(value.trim()) || !Number.isSafeInteger(q) || q < 1)
    throw Error('Cần số nguyên dương an toàn.')
  return q
}
export function message(e: unknown) {
  return e instanceof Error ? e.message : 'Không thể xử lý dữ liệu.'
}
function check(
  doc: Draft,
  sku: Sku | undefined,
  q: number,
  stock: Map<string, number>,
) {
  if (!sku || sku.active === false)
    return 'SKU không tồn tại hoặc đã ngừng hoạt động.'
  if (!Number.isSafeInteger(q) || q < 1) return 'Tổng số lượng không hợp lệ.'
  const n = stock.get(sku.id) ?? 0
  if (doc.direction === 'OUT' && q > n)
    return 'Tổng xuất ' + q + ' vượt tồn ' + n + '.'
  if (doc.direction === 'IN' && !Number.isSafeInteger(n + q))
    return 'Tồn dự kiến vượt giới hạn.'
}
export function validate(doc: Draft) {
  guard(doc)
  const stock = available(doc.warehouseId, doc.remote),
    byId = new Map((doc.remote?.skus ?? snapshot().skus).map((s) => [s.id, s]))
  for (const item of doc.items) {
    const error = check(doc, byId.get(item.skuId), item.quantity, stock)
    if (error) throw Error(error)
    byId.delete(item.skuId)
  }
  return doc
}
// Synchronous snapshot and one immutable merge for manual input, scanner and files.
export function preview(doc: Draft, rows: InputRow[]) {
  validate(doc)
  if (!rows.length) throw Error('Không có dòng dữ liệu.')
  const find = lookup(doc.remote),
    stock = available(doc.warehouseId, doc.remote)
  const items = new Map(doc.items.map((i) => [i.skuId, i]))
  const groups = new Map<
    string,
    { sku: Sku; total: number; lines: number[]; error?: string }
  >()
  const results = rows.map((row) => {
    try {
      if (row.error) throw Error(row.error)
      const sku = find(row),
        q = amount(row.quantity)
      const group = groups.get(sku.id) ?? {
        error: undefined,
        sku,
        total: 0,
        lines: [] as number[],
      }
      group.total += q
      group.lines.push(row.line)
      groups.set(sku.id, group)
      return { row, group, error: '' }
    } catch (e) {
      return { row, error: message(e) }
    }
  })
  const totals = new Map<string, bigint>()
  for (const [skuId, group] of groups) {
    const old = items.get(skuId),
      quantity = group.total + (old?.quantity ?? 0)
    group.error = check(doc, group.sku, quantity, stock)
    if (group.error) continue
    const unit = group.sku.unit
    totals.set(unit, (totals.get(unit) ?? 0n) + BigInt(group.total))
    items.set(skuId, { id: old?.id ?? crypto.randomUUID(), skuId, quantity })
  }
  for (const result of results) result.error ||= result.group?.error ?? ''
  const errors = results.filter((r) => r.error)
  const signature = JSON.stringify(
    results.map((r) => [
      r.group?.sku.id,
      r.group?.sku.version,
      r.group?.sku.unit,
      r.error,
    ]),
  )
  return {
    results,
    errors,
    groups,
    totals,
    signature,
    items: [...items.values()],
  }
}
export function merge(doc: Draft, rows: InputRow[], expected?: string): Draft {
  const next = preview(doc, rows)
  if (next.errors.length) throw Error(next.errors[0].error)
  if (expected !== undefined && expected !== next.signature)
    throw Error('Danh mục đã thay đổi. Hãy chọn lại tệp.')
  return { ...doc, items: next.items }
}
export function save(doc: Draft) {
  if (doc.remote) throw Error('Chỉ lưu nháp qua API.')
  validate(doc)
  const next = {
    ...doc,
    documentCode:
      snapshot().drafts.find((d) => d.id === doc.id)?.documentCode ??
      draftCode(doc.direction, snapshot().drafts),
    status: 'DRAFT' as const,
    version: doc.version + 1,
  }
  commit({
    drafts: [next, ...snapshot().drafts.filter((d) => d.id !== doc.id)],
  })
  return next
}
