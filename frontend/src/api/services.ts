import { apiClient } from './client'
export type Login = { username: string; password: string }
export type Session = {
  accessToken: string
  tokenType: 'Bearer'
  expiresAt: string
  userId: string
  role: 'ADMIN' | 'MANAGER' | 'STAFF'
  warehouseIds: string[]
}
export type Dashboard = {
  warehouseCount: number
  counts: {
    productCount: number
    skuCount: number
    lowStockSkuCount: number
    outOfStockSkuCount: number
  }
  inventory: { unit: string; quantity: string }[]
  purchaseOrders: Record<
    'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'RECEIVED',
    number
  >
  topProducts: { productId: string; product: string; movementCount: number }[]
  trend: { day: string; unit: string; inbound: string; outbound: string }[]
  recent: {
    id: string
    documentId: string
    documentCode: string
    warehouseCode: string
    warehouse: string
    product: string
    sku: string
    quantity: number
    unit: string
    direction: 'IN' | 'OUT'
    postedAt: string
  }[]
  alerts: {
    warehouseId: string
    skuId: string
    name: string
    product: string
    sku: string
    qty: number
    min: number | null
    unit: string
  }[]
  warehouses: {
    name: string
    inbound: number
    outbound: number
    warehouseId: string
    lowStockSkuCount: number
    postedDocumentCount: number
  }[]
}
function headers(session: Session) {
  return { Authorization: `Bearer ${session.accessToken}` }
}
export const services = {
  async login(credentials: Login) {
    return (await apiClient.post<Session>('/sessions', credentials)).data
  },
  async logout(session: Session) {
    await apiClient.delete('/sessions/current', { headers: headers(session) })
  },
  async dashboard(
    session: Session,
    params: { warehouseId?: string; from?: string; to?: string },
    signal?: AbortSignal,
  ) {
    return (
      await apiClient.get<Dashboard>('/dashboards', {
        headers: headers(session),
        params,
        signal,
      })
    ).data
  },
}
