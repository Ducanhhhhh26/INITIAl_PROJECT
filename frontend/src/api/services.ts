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
  warehouses: {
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
