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
    const regionCode = body.regionCode?.trim().toUpperCase() || null
    if (regionCode && !/^[A-Z][A-Z0-9]{1,7}$/.test(regionCode))
      throw new Problem(422, 'Mã khu vực không hợp lệ.', 'regionCode')
    const prefix = regionCode ? 'KHO-' + regionCode + '-' : 'KHO-'
    const used = new Set(snapshot().warehouses.map((w) => w.warehouseCode))
    let n = 1
    while (used.has(prefix + String(n).padStart(3, '0'))) n++
    if (body.active === false)
      throw new Problem(422, 'Không hỗ trợ ngừng hoạt động.')
    const row = {
      id: crypto.randomUUID(),
      regionCode,
      warehouseCode: prefix + String(n).padStart(3, '0'),
      address: body.address?.trim() || null,
      active: body.active ?? null,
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
    if (body.active === false)
      throw new Problem(422, 'Không hỗ trợ ngừng hoạt động.')
    const row = {
      ...old,
      address:
        body.address === undefined ? old.address : body.address?.trim() || null,
      active: body.active ?? old.active,
      name: required(body.name, 'name'),
      version: old.version + 1,
    }
    commit({ warehouses: replace(rows, row) })
    return { ...row }
  },
}
