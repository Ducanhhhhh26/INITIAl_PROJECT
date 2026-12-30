import type { StockDocument } from '../api/inventory'
import { buildLedger } from './ledger'
import { Problem } from '../api/problem'
import { useSyncExternalStore } from 'react'
import type { Query, Row } from '../api/catalog'
import { products, skus, warehouses, users, previewCode } from './catalog'
// Immutable sample history is reconstructed from seed IDs, never written into sessionStorage.
export const ledger = buildLedger()
export function draftCode(
  direction: StockDocument['direction'],
  drafts: StockDocument[],
) {
  const day = new Date(Date.now() + 7 * 3600000)
    .toISOString()
    .slice(0, 10)
    .replaceAll('-', '')
  const prefix = (direction === 'IN' ? 'PN-' : 'PX-') + day + '-'
  const used = new Set([
    ...ledger.references.values(),
    ...drafts.map((d) => d.documentCode),
  ])
  let n = 1
  while (used.has(prefix + String(n).padStart(3, '0'))) n++
  return prefix + String(n).padStart(3, '0')
}
const initial = {
  products,
  skus,
  warehouses,
  users,
  drafts: [] as (StockDocument & { owner: string })[],
}
const key = 'supplyflow.master.v1'
const dev = import.meta.env.DEV && import.meta.env.VITE_DATA_MODE === 'preview'
let db: typeof initial = structuredClone(initial)
if (dev) {
  const saved = sessionStorage.getItem(key)
  if (saved) {
    try {
      const data = JSON.parse(saved)
      data.drafts ??= []
      if (Object.keys(initial).every((k) => Array.isArray(data[k]))) {
        // Upgrade older preview sessions without replacing their products or SKUs.
        data.products = data.products.map(
          (p: (typeof products)[number], i: number) => ({
            ...p,
            productCode: p.productCode ?? previewCode(i + 1),
          }),
        )
        data.warehouses = data.warehouses.map(
          (w: (typeof warehouses)[number], i: number) => {
            const site = warehouses.find((item) => item.id === w.id)
            return {
              ...site,
              ...w,
              warehouseCode:
                w.warehouseCode ??
                site?.warehouseCode ??
                'KHO-' + String(i + 1).padStart(3, '0'),
            }
          },
        )
        for (const draft of data.drafts) {
          draft.documentCode ??= draftCode(draft.direction, data.drafts)
        }
        db = data
        sessionStorage.setItem(key, JSON.stringify(db))
      }
    } catch {
      /* Invalid preview data is ignored. */
    }
  }
}
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const snapshot = () => db
export function useStore() {
  return useSyncExternalStore(subscribe, snapshot)
}
export function commit(change: Partial<typeof db>) {
  const next = { ...db, ...change }
  if (dev) sessionStorage.setItem(key, JSON.stringify(next))
  db = next
  listeners.forEach((fn) => fn())
}
export { Problem }
export function required(value: string, field: string) {
  if (!value?.trim()) throw new Problem(422, 'Không được để trống.', field)
  return value.trim()
}
export function current<T extends Row>(
  rows: T[],
  id: string,
  version?: number,
) {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new Problem(404, 'Không tìm thấy dữ liệu.')
  if (
    version !== undefined &&
    (!Number.isSafeInteger(version) || row.version !== version)
  )
    throw new Problem(409, 'Dữ liệu đã thay đổi. Hãy tải lại.')
  return row
}
export function forUpdate<T extends Row>(
  rows: T[],
  id: string,
  version: number,
) {
  if (!Number.isSafeInteger(version))
    throw new Problem(422, 'Thiếu phiên bản dữ liệu.')
  return current(rows, id, version)
}
export function paginate<T extends Row>(rows: T[], { page, size }: Query) {
  if (
    !Number.isInteger(page) ||
    !Number.isInteger(size) ||
    page < 0 ||
    size < 1 ||
    size > 100
  )
    throw new Problem(422, 'Phân trang không hợp lệ.')
  const items = [...rows]
    .sort((a, b) => a.id.localeCompare(b.id))
    .slice(page * size, (page + 1) * size)
  return structuredClone({ items, page, size, totalElements: rows.length })
}
const sessionKey = 'supplyflow.preview'
let memorySession: string | undefined
export function setSession(id?: string) {
  memorySession = id
  if (dev) {
    if (id) sessionStorage.setItem(sessionKey, id)
    else sessionStorage.removeItem(sessionKey)
  }
}
export function actor() {
  const session = dev ? sessionStorage.getItem(sessionKey) : memorySession
  return db.users.find(
    (u) =>
      !u.locked &&
      (session === 'active' ? u.id === users[0].id : session === u.id),
  )
}
export function visibleWarehouses(user = actor()) {
  return db.warehouses.filter(
    (w) => user?.role === 'ADMIN' || user?.warehouseIds.includes(w.id),
  )
}
export async function authorize(write = false, delay = true) {
  if (delay) await new Promise((resolve) => setTimeout(resolve, 100))
  const fault = dev ? Number(sessionStorage.getItem('sf.fault')) : 0
  if (fault) throw new Problem(fault, 'Lỗi kiểm thử ' + fault)
  const user = actor()
  if (!user) throw new Problem(401, 'Vui lòng đăng nhập.')
  if (write && user.role !== 'ADMIN')
    throw new Problem(403, 'Bạn không có quyền thao tác.')
  return user
}
export function replace<T extends Row>(rows: T[], next: T) {
  return rows.map((r) => (r.id === next.id ? next : r))
}
