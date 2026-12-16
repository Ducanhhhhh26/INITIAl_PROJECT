import type { UserService, AccountInput } from '../api/catalog'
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
} from './store'
import { roles } from './catalog'
function access({
  role,
  warehouseIds,
}: Pick<AccountInput, 'role' | 'warehouseIds'>) {
  if (!roles.includes(role)) throw new Problem(422, 'Vai trò không hợp lệ.')
  if (
    !Array.isArray(warehouseIds) ||
    new Set(warehouseIds).size !== warehouseIds.length ||
    warehouseIds.some((id) => !snapshot().warehouses.some((w) => w.id === id))
  )
    throw new Problem(422, 'Danh sách kho không hợp lệ.')
  return { role, warehouseIds: [...warehouseIds] }
}
export const users: UserService<AccountInput> = {
  async list(params) {
    await authorize(true)
    return paginate(snapshot().users, params)
  },
  async get(id) {
    await authorize(true)
    return structuredClone(current(snapshot().users, id))
  },
  async create(body) {
    await authorize(true)
    const username = required(body.username, 'username')
    if (snapshot().users.some((u) => u.username === username))
      throw new Problem(409, 'Tên đăng nhập đã tồn tại.', 'username')
    const row = {
      id: crypto.randomUUID(),
      username,
      ...access(body),
      locked: false,
      version: 0,
    }
    commit({ users: [...snapshot().users, row] })
    return structuredClone(row)
  },
  async update(id, body) {
    await authorize(true)
    const rows = snapshot().users
    const old = forUpdate(rows, id, body.version)
    if (typeof body.locked !== 'boolean')
      throw new Problem(422, 'Trạng thái không hợp lệ.')
    const row = {
      ...old,
      ...access(body),
      locked: body.locked,
      version: old.version + 1,
    }
    commit({ users: replace(rows, row) })
    return structuredClone(row)
  },
}
