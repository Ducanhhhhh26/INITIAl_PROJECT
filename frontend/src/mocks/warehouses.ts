import type { WarehouseService } from '../api/catalog'
import {
  authorize,
  commit,
  current,
  forUpdate,
  paginate,
  Problem,
  replace,
  required,
  snapshot,
  visibleWarehouses,
} from './store'
export const warehouses: WarehouseService = {
  async list(params) {
    const user = await authorize()
    return paginate(visibleWarehouses(user), params)
  },
  async get(id) {
    const user = await authorize()
    if (user.role !== 'ADMIN' && !user.warehouseIds.includes(id))
      throw new Problem(403, 'Kho nằm ngoài phạm vi được cấp.')
    return { ...current(snapshot().warehouses, id) }
  },
  async create(body) {
    await authorize(true)
    const row = {
      id: crypto.randomUUID(),
      version: 0,
      name: required(body.name, 'name'),
    }
    commit({ warehouses: [...snapshot().warehouses, row] })
    return { ...row }
  },
  async update(id, body) {
    await authorize(true)
    const rows = snapshot().warehouses
    const old = forUpdate(rows, id, body.version)
    const row = {
      id,
      name: required(body.name, 'name'),
      version: old.version + 1,
    }
    commit({ warehouses: replace(rows, row) })
    return { ...row }
  },
}
