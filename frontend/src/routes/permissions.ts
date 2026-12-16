import type { Role } from '../api/catalog'
const matrix: Record<string, Role[]> = {
  '/users': ['ADMIN'],
  '/audit-logs': ['ADMIN'],
  '/settings': ['ADMIN'],
  '/products': ['ADMIN', 'MANAGER', 'STAFF'],
  '/warehouses': ['ADMIN', 'MANAGER', 'STAFF'],
  '/suppliers': ['ADMIN', 'MANAGER'],
  '/dashboard': ['ADMIN', 'MANAGER'],
  '/inventory': ['MANAGER', 'STAFF'],
  '/stock/in': ['MANAGER', 'STAFF'],
  '/stock/out': ['MANAGER', 'STAFF'],
  '/stock/movements': ['MANAGER', 'STAFF'],
  '/purchase-orders': ['MANAGER', 'STAFF'],
}
export const allowed = (path: string, role: Role) =>
  matrix[path]?.includes(role) ?? false
export const home = (role: Role) =>
  role === 'STAFF' ? '/products' : '/dashboard'
