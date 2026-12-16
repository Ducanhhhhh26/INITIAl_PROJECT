import type { Balance, Movement, Pair } from '../../api/inventory'
export const pairKey = ({ warehouseId, skuId }: Pair) =>
  warehouseId + '/' + skuId
export const delta = (m: Movement) =>
  m.direction === 'IN' ? m.quantity : -m.quantity
export function belowMinimum(onHand: number, minimum: number | null) {
  return minimum === null ? null : onHand < minimum
}
export function stockLevel(b: Balance) {
  if (b.lowStock === null) return 'Chưa cấu hình'
  if (b.onHand === 0) return 'Hết hàng'
  return b.lowStock ? 'Sắp hết hàng' : 'Đủ tồn'
}
// A read-only projection from posted lines. Never synthesize zero balances for missing pairs.
export function projectBalances(
  movements: Movement[],
  minimums: Map<string, number>,
) {
  const rows = new Map<string, Balance>()
  for (const movement of movements) {
    const key = pairKey(movement)
    const onHand = (rows.get(key)?.onHand ?? 0) + delta(movement)
    const minimumStock = minimums.get(key) ?? null
    rows.set(key, {
      warehouseId: movement.warehouseId,
      skuId: movement.skuId,
      onHand,
      minimumStock,
      lowStock: belowMinimum(onHand, minimumStock),
    })
  }
  return [...rows.values()]
}
export function stockTime(instant: string) {
  const local = new Date(Date.parse(instant) + 7 * 3600000).toISOString()
  return (
    local.slice(0, 10).split('-').reverse().join('/') +
    ' ' +
    local.slice(11, 16)
  )
}
export function midnight(day: string, following = false) {
  const start = Date.parse(day + 'T00:00:00+07:00')
  return new Date(start + (following ? 86400000 : 0)).toISOString()
}
