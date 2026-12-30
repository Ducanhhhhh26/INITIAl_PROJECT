import { useState } from 'react'
import type { User, Warehouse, Role } from '../../api/catalog'
import { collect } from '../../api/catalog'
import { master } from '../../api/master'
import { Icon } from '../../components/UI'
import {
  Actions,
  Field,
  Filter,
  Modal,
  Search,
  Table,
  useList,
  usePage,
  useToast,
} from '../master/Controls'
import { roles } from '../../mocks/catalog'

async function load() {
  const [items, locations] = await Promise.all([
    collect(master.users.list),
    collect(master.warehouses.list),
  ])
  return { items, locations }
}
const status = (u: User) => (u.locked ? 'Đã khóa' : 'Đang hoạt động')
type Editor = { row?: User; view?: boolean }
function UserEditor({
  editor,
  locations,
  close,
  saved,
}: {
  editor: Editor
  locations: Warehouse[]
  close: () => void
  saved: () => void
}) {
  const { row, view } = editor
  const [role, setRole] = useState<Role>(row?.role ?? 'STAFF')
  return (
    <Modal
      title={
        view
          ? 'Chi tiết người dùng'
          : row
            ? 'Phân quyền người dùng'
            : 'Thêm người dùng'
      }
      close={close}
      confirm={
        row
          ? 'Xác nhận thay đổi vai trò, trạng thái và phạm vi kho của ' +
            row.username +
            '?'
          : undefined
      }
      submit={
        view
          ? undefined
          : async (data) => {
              const warehouseIds = data.getAll('warehouseIds').map(String)
              if (row)
                await master.users.update(row.id, {
                  role,
                  warehouseIds,
                  locked: data.has('locked'),
                  version: row.version,
                })
              else
                await master.createUser(
                  {
                    username: String(data.get('username')),
                    role,
                    warehouseIds,
                  },
                  data,
                )
              saved()
            }
      }
    >
      <Field
        name="username"
        label="Tên đăng nhập *"
        value={row?.username}
        readOnly={!!row}
      />
      <label>
        Vai trò
        <select
          className="field"
          name="role"
          disabled={view}
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
        >
          {roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <fieldset
        className="grid gap-2 border border-border p-3 rounded-md"
        disabled={view}
      >
        <legend className="text-label-md">Kho được phân quyền</legend>
        {role === 'ADMIN' && (
          <p className="text-body-sm text-text-secondary">
            Quyền quản trị áp dụng toàn hệ thống theo từng thao tác.
          </p>
        )}
        {locations.map((w) => (
          <label key={w.id} className="flex gap-2 items-center">
            <input
              type="checkbox"
              className="accent-primary"
              name="warehouseIds"
              defaultChecked={row?.warehouseIds.includes(w.id)}
              value={w.id}
            />
            {w.name} · {w.warehouseCode}
          </label>
        ))}
      </fieldset>
      {row ? (
        <label className="flex gap-2 items-center">
          <input
            type="checkbox"
            name="locked"
            disabled={view}
            defaultChecked={row.locked}
          />
          Khóa tài khoản
        </label>
      ) : master.mode === 'rest' ? (
        <label>
          Mật khẩu ban đầu * (từ 12 ký tự, tối đa 72 byte)
          <input
            className="field"
            type="password"
            name="password"
            minLength={12}
            autoComplete="new-password"
            required
          />
        </label>
      ) : (
        <p className="text-body-sm text-text-secondary">
          Bản mô phỏng không tạo hoặc lưu mật khẩu.
        </p>
      )}
    </Modal>
  )
}
export function Users() {
  const { data, state, reload } = useList(load)
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [filter, setFilter] = useState('')
  const [editor, edit] = useState<Editor>()
  const { toast, notify } = useToast()
  const rows = (data?.items ?? []).filter(
    (u) =>
      (!role || role === u.role) &&
      (!filter || status(u) === filter) &&
      u.username.toLowerCase().includes(q.trim().toLowerCase()),
  )
  const page = usePage(rows, 5)
  if (!data) return state
  return (
    <>
      <div className="toolbar">
        <Search
          label="Tìm tên đăng nhập"
          value={q}
          change={(v) => {
            setQ(v)
            page.reset()
          }}
        />
        <Filter
          title="Tất cả vai trò"
          values={roles}
          value={role}
          change={(v) => {
            setRole(v)
            page.reset()
          }}
        />
        <Filter
          title="Tất cả trạng thái"
          values={['Đang hoạt động', 'Đã khóa']}
          value={filter}
          change={(v) => {
            setFilter(v)
            page.reset()
          }}
        />
        <button className="primary" onClick={() => edit({})}>
          <Icon name="person_add" />
          Thêm người dùng
        </button>
      </div>
      <Table
        headers={[
          'Tên đăng nhập',
          'Vai trò',
          'Kho được phân quyền',
          'Trạng thái',
          'Thao tác',
        ]}
        pager={page.pager}
        empty={!rows.length}
      >
        {page.items.map((row) => (
          <tr key={row.id}>
            <td>
              <button
                className="hover:text-primary text-left"
                onClick={() => edit({ row, view: true })}
              >
                {row.username}
              </button>
            </td>
            <td>
              <span
                className={
                  row.role === 'ADMIN'
                    ? 'badge bg-primary-tint text-on-primary-tint'
                    : row.role === 'MANAGER'
                      ? 'badge bg-warning-tint text-on-warning-tint'
                      : 'badge bg-surface-subtle'
                }
              >
                {row.role}
              </span>
            </td>
            <td>
              {row.role === 'ADMIN'
                ? 'Toàn hệ thống'
                : data.locations
                    .filter((w) => row.warehouseIds.includes(w.id))
                    .map((w) => w.name + ' · ' + w.warehouseCode)
                    .join(', ') || 'Chưa gán kho'}
            </td>
            <td>
              <span
                className={
                  row.locked
                    ? 'badge bg-error-tint text-on-error-tint'
                    : 'badge bg-success-tint text-on-success-tint'
                }
              >
                {status(row)}
              </span>
            </td>
            <td>
              <div className="flex justify-end items-center">
                <button
                  className="secondary whitespace-nowrap"
                  onClick={() => edit({ row })}
                >
                  <Icon name="edit" />
                  Phân quyền
                </button>
                <Actions
                  view={() => edit({ row, view: true })}
                  edit={() => edit({ row })}
                  label="Phân quyền"
                />
              </div>
            </td>
          </tr>
        ))}
      </Table>
      {editor && (
        <UserEditor
          editor={editor}
          locations={data.locations}
          close={() => edit(undefined)}
          saved={() => {
            if (!editor.row) {
              setQ('')
              setRole('')
              setFilter('')
              page.last(data.items.length)
            }
            edit(undefined)
            reload()
            notify('Đã lưu người dùng')
          }}
        />
      )}
      {toast}
    </>
  )
}
