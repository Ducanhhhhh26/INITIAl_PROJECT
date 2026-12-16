import { snapshot, actor } from './store'
import type { Login } from '../api/services'
export const account = {
  username: 'trung.nguyen',
  name: 'Nguyễn Thành Trung',
  initials: 'TT',
  role: 'ADMIN',
  email: 'trung.nguyen@supplyflow.vn',
  roleLabel: 'Quản trị viên hệ thống',
}
export const loginContent = {
  version: 'v2.4.0',
  copyright: '© 2026 SupplyFlow Enterprise',
  facts: [
    ['100%', 'Không âm kho'],
    ['3 Kho', 'Phân quyền chặt chẽ'],
    ['Audit', 'Ghi sổ bất biến'],
  ],
}
export function demoLogin({ username, password }: Login) {
  if (!password.trim()) return
  return snapshot().users.find(
    (u) => !u.locked && u.username === username.trim(),
  )?.id
}
export function profile() {
  const u = actor()
  if (!u) return account
  const base =
    u.username === account.username
      ? account
      : {
          name: u.username,
          email: u.username,
          initials: u.username.slice(0, 2).toUpperCase(),
        }
  return {
    ...base,
    role: u.role,
    roleLabel: {
      ADMIN: 'Quản trị viên hệ thống',
      MANAGER: 'Quản lý kho',
      STAFF: 'Nhân viên kho',
    }[u.role],
  }
}
