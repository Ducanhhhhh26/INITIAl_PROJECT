import { collect, siteLabel } from '../../api/catalog'
import type { Movement, Pair } from '../../api/inventory'
import { master } from '../../api/master'
import { pairKey } from './stock'

export async function readStock(warehouseId?: string) {
  const { inventory } = master
  const [warehouses, products, skus, balances, movements] = await Promise.all([
    collect(master.warehouses.list),
    collect(master.products.list),
    collect(master.skus.list),
    collect((p) => inventory.balances({ ...p, warehouseId })),
    collect((p) => inventory.movements({ ...p, warehouseId })),
  ])
  const bySku = new Map(skus.map((s) => [s.id, s]))
  const names = new Map(
    products.map((p) => [p.id, p.name + ' · ' + p.productCode]),
  )
  const sites = new Map(warehouses.map((w) => [w.id, siteLabel(w)]))
  function describe(row: Pair) {
    const sku = bySku.get(row.skuId)
    return {
      sku: sku?.code ?? '—',
      unit: sku?.unit ?? '—',
      warehouse: sites.get(row.warehouseId) ?? '—',
      product: sku ? (names.get(sku.productId) ?? '—') : '—',
      productId: sku?.productId,
    }
  }
  const last = new Map<string, Movement>()
  for (const m of movements) if (!last.has(pairKey(m))) last.set(pairKey(m), m)
  return {
    warehouses,
    products,
    bySku,
    balances: balances.map((b) => ({
      ...b,
      ...describe(b),
      last: last.get(pairKey(b))?.postedAt,
    })),
    movements: movements.map((m) => ({
      ...m,
      ...describe(m),
      reference: m.documentCode,
    })),
  }
}
export type Records = Awaited<ReturnType<typeof readStock>>
export type StockRow = Records['balances'][number]
export type HistoryRow = Records['movements'][number]
export function matches(row: StockRow | HistoryRow, q: string) {
  const values = [row.product, row.sku, row.warehouse]
  if ('reference' in row)
    values.push(row.reference, row.orderCode ?? '', row.stockDocumentId)
  return values.some((v) =>
    v.toLocaleLowerCase('vi').includes(q.trim().toLocaleLowerCase('vi')),
  )
}
export const number = (n: number) => n.toLocaleString('vi-VN')
