import { collect, type Page, type Query } from './catalog'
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
  postedBy?: string
  postedByUsername?: string
  documentCode: string
  orderCode?: string | null
  id: string
  stockDocumentId: string
  stockDocumentItemId: string
  direction: Direction
  quantity: number
  postedAt: string
}
export type StockDocument = {
  documentCode?: string
  orderCode?: string | null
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

export function restDocuments(session: Session) {
  const headers = { Authorization: 'Bearer ' + session.accessToken }
  const path = '/stock-documents'
  return {
    drafts: (direction: Direction) =>
      collect(
        async (p) =>
          (
            await apiClient.get<Page<StockDocument>>(path, {
              headers,
              params: { ...p, direction, status: 'DRAFT' },
            })
          ).data,
      ),
    async save(doc: StockDocument, existing: boolean) {
      const payload = {
        warehouseId: doc.warehouseId,
        items: doc.items.map(({ skuId, quantity }) => ({ skuId, quantity })),
      }
      return existing
        ? (
            await apiClient.put<StockDocument>(
              path + '/' + doc.id,
              { ...payload, version: doc.version },
              { headers },
            )
          ).data
        : (
            await apiClient.post<StockDocument>(
              path,
              { ...payload, direction: doc.direction },
              { headers },
            )
          ).data
    },
    async post(doc: StockDocument) {
      return (
        await apiClient.post<StockDocument>(
          path + '/' + doc.id + '/postings',
          { version: doc.version },
          { headers },
        )
      ).data
    },
  }
}
