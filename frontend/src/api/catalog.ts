import { apiClient } from './client'
import type { Session } from './services'
export type Row = { id: string; version: number }
export type Name = { name: string }
export type Rename = Name & { version: number }
export type Product = Row & Name & { readonly productCode: string }
type ProductQuery = Query & { productCode?: string }
export type NewSku = {
  productId: string
  code: string
  unit: string
  barcode?: string | null
}
export type EditSku = Omit<NewSku, 'productId'> & { version: number }
export type Sku = Row & NewSku & { active?: boolean }
export type Page<T> = {
  items: T[]
  page: number
  size: number
  totalElements: number
}
export type Query = { page: number; size: number }
export type SkuQuery = Query & {
  productId?: string
  code?: string
  barcode?: string
}
export interface Resource<T, C, U, Q = Query> {
  list: (params: Q) => Promise<Page<T>>
  create: (body: C) => Promise<T>
  update: (id: string, body: U) => Promise<T>
}
export type ProductService = Resource<Product, Name, Rename, ProductQuery>
export type SkuService = Resource<Sku, NewSku, EditSku, SkuQuery>
export function restResource<T, C, U, Q = Query>(
  session: Session,
  path: string,
) {
  const config = { headers: { Authorization: 'Bearer ' + session.accessToken } }
  const resource: Resource<T, C, U, Q> = {
    list: async (params) =>
      (await apiClient.get<Page<T>>(path, { ...config, params })).data,
    create: async (body) => (await apiClient.post<T>(path, body, config)).data,
    update: async (id, body) =>
      (await apiClient.put<T>(path + '/' + id, body, config)).data,
  }
  return resource
}
export function restCatalog(session: Session) {
  return {
    products: restResource<Product, Name, Rename, ProductQuery>(
      session,
      '/products',
    ),
    skus: restResource<Sku, NewSku, EditSku, SkuQuery>(session, '/skus'),
  }
}
// The contract only supports paging for names. Filter the complete snapshot locally.
export async function collect<T>(list: (params: Query) => Promise<Page<T>>) {
  const rows: T[] = []
  for (let page = 0; ; page++) {
    const result = await list({ page, size: 100 })
    rows.push(...result.items)
    if (!result.items.length || rows.length >= result.totalElements) return rows
  }
}
type SiteDetails = { address?: string | null; active?: boolean | null }
type NewWarehouse = Name & SiteDetails & { regionCode?: string }
type EditWarehouse = Rename & SiteDetails
export type Warehouse = Row &
  Name &
  SiteDetails & { warehouseCode: string; regionCode?: string | null }
export const siteLabel = (w: Warehouse) => w.name + ' · ' + w.warehouseCode
export type WarehouseService = Resource<
  Warehouse,
  NewWarehouse,
  EditWarehouse
> & {
  get: (id: string) => Promise<Warehouse>
}
export function restWarehouses(session: Session): WarehouseService {
  return {
    ...restResource<Warehouse, NewWarehouse, EditWarehouse>(
      session,
      '/warehouses',
    ),
    get: async (id) =>
      (
        await apiClient.get<Warehouse>('/warehouses/' + id, {
          headers: { Authorization: 'Bearer ' + session.accessToken },
        })
      ).data,
  }
}
export type Role = Session['role']
export type User = Row & {
  username: string
  role: Role
  locked: boolean
  warehouseIds: string[]
}
export type Access = Pick<User, 'role' | 'warehouseIds' | 'locked' | 'version'>
export type AccountInput = Pick<User, 'username' | 'role' | 'warehouseIds'>
export type NewUser = AccountInput & { password: string }
export type UserService<C = NewUser> = Resource<User, C, Access> & {
  get: (id: string) => Promise<User>
}
export function restUsers(session: Session): UserService {
  return {
    ...restResource<User, NewUser, Access>(session, '/users'),
    get: async (id) =>
      (
        await apiClient.get<User>('/users/' + id, {
          headers: { Authorization: 'Bearer ' + session.accessToken },
        })
      ).data,
  }
}
