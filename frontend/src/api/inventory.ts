import type { Page, Query } from './catalog'
import { apiClient } from './client'
import type { Session } from './services'

export type Pair = { warehouseId: string; skuId: string }
export type Balance = Pair & {
  onHand: number
  minimumStock: number | null
  lowStock: boolean | null
}
export type Direction = 'IN' | 'OUT'
export type Movement = Pair & {
  id: string
  stockDocumentId: string
  stockDocumentItemId: string
  direction: Direction
  quantity: number
  postedAt: string
}
export type StockDocument = {
  id: string
  warehouseId: string
  direction: Direction
  status: 'DRAFT' | 'POSTED'
  version: number
  postedAt: string | null
  purchaseOrderId: string | null
  items: { id: string; skuId: string; quantity: number }[]
}
export type BalanceQuery = Query & Partial<Pair>
export type MovementQuery = BalanceQuery & { from?: string; to?: string }
export interface InventoryService {
  balances: (params: BalanceQuery) => Promise<Page<Balance>>
  movements: (params: MovementQuery) => Promise<Page<Movement>>
  source: (id: string) => Promise<StockDocument>
}
export function restInventory(session: Session): InventoryService {
  const headers = { Authorization: 'Bearer ' + session.accessToken }
  return {
    balances: async (params) =>
      (
        await apiClient.get<Page<Balance>>('/inventory-balances', {
          headers,
          params,
        })
      ).data,
    movements: async (params) =>
      (
        await apiClient.get<Page<Movement>>('/stock-movements', {
          headers,
          params,
        })
      ).data,
    source: async (id) =>
      (
        await apiClient.get<StockDocument>(
          '/stock-documents/' + encodeURIComponent(id),
          { headers },
        )
      ).data,
  }
}
