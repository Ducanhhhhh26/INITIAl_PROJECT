import { locations, skus } from './catalog'
import { actor, ledger, snapshot, visibleWarehouses, Problem } from './store'
import { reference } from './inventory'
import { midnight, stockTime } from '../features/inventory/stock'
function activeWarehouses() {
  return visibleWarehouses()
    .filter((w) => w.active !== false)
    .map((w) => ({ ...w, code: w.warehouseCode }))
}
export function warehouseOptions(compact = false) {
  const warehouses = activeWarehouses()
  return [
    {
      id: undefined,
      value: 'all',
      label: compact
        ? `Tất cả kho (${warehouses.length})`
        : `Toàn hệ thống (${warehouses.length} kho)`,
    },
    ...warehouses.map(({ name, code, id }) => ({
      id,
      label: compact ? name : `${name} (${code})`,
      value: code,
    })),
  ]
}
export const periods = [
  { value: '7d', label: '7 ngày qua (08/12 – 14/12)' },
  { value: '30d', label: '30 ngày qua' },
  { value: 'month', label: 'Tháng 12/2026' },
]
export const units = [
  { value: 'cai', label: 'ĐVT: Cái / Chiếc' },
  { value: 'thung', label: 'ĐVT: Thùng / Hộp' },
  { value: 'kg', label: 'ĐVT: Kilôgam (Kg)' },
]

export function previewDashboard(code: string, period: string, unit: string) {
  const user = actor()
  if (!user) throw new Problem(401, 'Vui lòng đăng nhập.')
  if (user.role === 'STAFF') throw new Problem(403, 'Không có quyền truy cập.')
  const selected = activeWarehouses().filter(
    (w) => code === 'all' || w.code === code,
  )
  if (code !== 'all' && !selected.length)
    throw new Problem(403, 'Kho ngoài phạm vi.')
  const detail = user.role === 'MANAGER'
  const ids = new Set(selected.map((w) => w.id))
  const balances = ledger.balances.filter((b) => ids.has(b.warehouseId))
  const moves = ledger.movements.filter((m) => ids.has(m.warehouseId))
  const docs = [...ledger.documents.values()].filter(
    (d) => ids.has(d.warehouseId) && d.status === 'POSTED',
  )
  const from = midnight(
    period === '7d'
      ? '2026-12-08'
      : period === 'month'
        ? '2026-12-01'
        : '2026-11-15',
  )
  const until = midnight('2026-12-15')
  const today = midnight('2026-12-14')
  const daily = docs.filter(
    (d) => d.postedAt && d.postedAt >= today && d.postedAt < until,
  )
  const items = new Map(snapshot().skus.map((s) => [s.id, s]))
  const products = new Map(snapshot().products.map((p) => [p.id, p.name]))
  const alerts = balances.filter((b) => b.lowStock)
  const global = user.role === 'ADMIN' && code === 'all'
  const additions = global ? snapshot().skus.length - skus.length : 0
  const chart = Array.from({ length: 7 }, (_, i) => ({
    day: String(i + 8).padStart(2, '0') + '/12',
    inbound: 0,
    outbound: 0,
  }))
  const first = midnight('2026-12-08')
  const unitsByGroup: Record<string, string[]> = {
    cai: ['Cái', 'Chiếc'],
    thung: ['Thùng', 'Hộp'],
    kg: ['Kg', 'kg'],
  }
  for (const m of moves) {
    const day = Math.floor(
      (Date.parse(m.postedAt) - Date.parse(first)) / 86400000,
    )
    const sku = items.get(m.skuId)
    if (chart[day] && sku && unitsByGroup[unit]?.includes(sku.unit))
      chart[day][m.direction === 'IN' ? 'inbound' : 'outbound'] += m.quantity
  }
  const indexes = selected.map((w) => locations.findIndex((l) => l.id === w.id))
  return {
    active: global ? items.size : balances.length,
    added:
      indexes.reduce((sum, i) => sum + ([12, 8, 4][i] ?? 0), 0) + additions,
    low: alerts.length,
    cities: selected.map(
      (w, i) => ['TP.HCM', 'Hà Nội', 'Đà Nẵng'][indexes[i]] ?? w.name,
    ),
    inbound: daily.filter((d) => d.direction === 'IN').length,
    outbound: daily.filter((d) => d.direction === 'OUT').length,
    posted: docs.filter(
      (d) => d.postedAt && d.postedAt >= from && d.postedAt < until,
    ).length,
    chart,
    movements: detail
      ? moves.slice(0, 4).map((m) => {
          const sku = items.get(m.skuId)!
          return {
            key: m.id,
            id: reference(m.stockDocumentId),
            code:
              selected.find((w) => w.id === m.warehouseId)?.warehouseCode ??
              '—',
            product: products.get(sku.productId)!,
            amount:
              (m.direction === 'IN' ? '+' : '-') + m.quantity + ' ' + sku.unit,
            time: stockTime(m.postedAt).slice(-5),
          }
        })
      : [],
    alerts: detail
      ? selected
          .flatMap((w) =>
            alerts
              .filter((b) => b.warehouseId === w.id)
              .slice(0, 2)
              .map((b) => {
                const sku = items.get(b.skuId)!
                return {
                  key: w.id + b.skuId,
                  sku: sku.code,
                  product: products.get(sku.productId)!,
                  name: w.name,
                  qty: b.onHand,
                  min: b.minimumStock,
                  unit: sku.unit,
                }
              }),
          )
          .slice(0, 4)
      : [],
  }
}
export type Preview = ReturnType<typeof previewDashboard>
