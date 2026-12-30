import { useState } from 'react'
import { collect, type Warehouse } from '../../api/catalog'
import { Icon } from '../../components/UI'
import { Problem } from '../../api/problem'
import { master } from '../../api/master'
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

const load = async () => ({
  items: await collect(master.warehouses.list),
  users: [],
})
const loadAdmin = async () => {
  const [items, users] = await Promise.all([
    collect(master.warehouses.list),
    collect(master.users.list),
  ])
  return { items, users }
}
const status = (w: Warehouse) =>
  w.active == null
    ? 'Chưa xác nhận'
    : w.active
      ? 'Đang hoạt động'
      : 'Ngừng hoạt động'
export function Warehouses({ admin }: { admin: boolean }) {
  const { data, state, reload } = useList(admin ? loadAdmin : load)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('')
  const [id, select] = useState('')
  const [editor, edit] = useState<Warehouse | 'new'>()
  const { toast, notify } = useToast()
  const rows = (data?.items ?? []).filter((w) => {
    const { address, warehouseCode } = w
    return (
      (!filter || status(w) === filter) &&
      [w.name, warehouseCode, address ?? '', w.id].some((s) =>
        s.toLowerCase().includes(q.trim().toLowerCase()),
      )
    )
  })
  const page = usePage(rows, 4)
  const selected = page.items.find((w) => w.id === id) ?? page.items[0]
  if (!data) return state
  const staff =
    admin && selected
      ? data.users.filter((u) => u.warehouseIds.includes(selected.id))
      : []
  function view(w: Warehouse) {
    select(w.id)
    if (innerWidth < 1280)
      requestAnimationFrame(() =>
        document.querySelector('main aside')?.scrollIntoView(),
      )
  }
  return (
    <>
      <div className="toolbar">
        <Search
          label="Tìm tên, mã kho hoặc địa chỉ"
          value={q}
          change={(s) => {
            setQ(s)
            page.reset()
          }}
        />

        <Filter
          title="Tất cả trạng thái"
          values={['Đang hoạt động', 'Ngừng hoạt động', 'Chưa xác nhận']}
          value={filter}
          change={(s) => {
            setFilter(s)
            page.reset()
          }}
        />
        {admin && (
          <button className="primary" onClick={() => edit('new')}>
            <Icon name="add" />
            Thêm kho hàng
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 min-w-0">
          <Table
            headers={['Mã kho', 'Tên kho', 'Địa chỉ', 'Trạng thái', 'Thao tác']}
            pager={page.pager}
            empty={!rows.length}
          >
            {page.items.map((w) => (
              <tr
                key={w.id}
                className={w.id === selected?.id ? 'bg-primary-tint/50' : ''}
              >
                <td>{w.warehouseCode}</td>
                <td>
                  <button
                    className="text-left text-label-lg hover:text-primary"
                    onClick={() => view(w)}
                  >
                    {w.name}
                  </button>
                </td>
                <td className="text-text-secondary">
                  {w.address || 'Chưa cập nhật'}
                </td>
                <td>
                  <span
                    className={
                      w.active
                        ? 'badge bg-success-tint text-on-success-tint'
                        : 'badge bg-surface-subtle text-text-secondary'
                    }
                  >
                    {status(w)}
                  </span>
                </td>
                <td>
                  <Actions
                    view={() => view(w)}
                    edit={admin ? () => edit(w) : undefined}
                  />
                </td>
              </tr>
            ))}
          </Table>
        </div>
        {selected && (
          <aside className="panel p-5 grid gap-4 break-words scroll-mt-20">
            <div className="flex justify-between gap-2 items-center flex-wrap">
              <span className="font-mono text-mono-sm break-all">
                {selected.warehouseCode}
              </span>
              <span className="text-label-md text-text-secondary">
                {status(selected)}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="min-w-0">
                <h2 className="text-title-md">{selected.name}</h2>
                <p className="text-text-secondary text-body-sm">
                  {selected.address || 'Chưa cập nhật'}
                </p>
              </div>
              {admin && (
                <button
                  className="icon-btn"
                  aria-label="Chỉnh sửa kho"
                  onClick={() => edit(selected)}
                >
                  <Icon name="edit" />
                </button>
              )}
            </div>
            {admin && (
              <>
                <div className="p-3 bg-page-bg rounded-md border border-border">
                  Nhân sự được phân quyền · {staff.length}
                </div>
                {staff.map((u) => (
                  <div
                    className="flex items-center justify-between gap-2 text-body-sm"
                    key={u.id}
                  >
                    <span className="min-w-0">
                      {u.username}
                      {u.locked && ' · Đã khóa'}
                    </span>
                    <span className="badge bg-primary-tint text-on-primary-tint">
                      {u.role}
                    </span>
                  </div>
                ))}
              </>
            )}
          </aside>
        )}
      </div>
      {editor && (
        <Modal
          title={editor === 'new' ? 'Thêm kho hàng' : 'Chỉnh sửa kho'}
          close={() => edit(undefined)}
          submit={async (form) => {
            const name = String(form.get('name'))
            const details = {
              name,
              address: String(form.get('address')).trim() || null,
              ...(form.has('active') ? { active: true } : {}),
            }
            const regionCode = String(form.get('regionCode') ?? '').trim()
            if (regionCode && !/^[a-zA-Z][a-zA-Z0-9]{1,7}$/.test(regionCode))
              throw new Problem(
                422,
                'Nhập 2–8 ký tự, bắt đầu bằng chữ cái.',
                'regionCode',
              )
            const row =
              editor === 'new'
                ? await master.warehouses.create({ ...details, regionCode })
                : await master.warehouses.update(editor.id, {
                    ...details,
                    version: editor.version,
                  })
            if (editor === 'new') {
              setQ('')
              setFilter('')
              page.show((item) => item.id === row.id)
            }
            select(row.id)
            edit(undefined)
            reload()
            notify('Đã lưu kho hàng')
          }}
        >
          <Field
            name="name"
            label="Tên kho *"
            value={editor === 'new' ? '' : editor.name}
          />
          {editor === 'new' ? (
            <Field name="regionCode" label="Mã khu vực (VD HN, DN, HCM)" />
          ) : (
            <Field
              name="warehouseCode"
              label="Mã kho"
              value={editor.warehouseCode}
              readOnly
            />
          )}
          <Field
            name="address"
            label="Địa chỉ"
            value={editor === 'new' ? '' : (editor.address ?? '')}
          />
          {(editor === 'new' || editor.active == null) && (
            <label className="flex items-center gap-2">
              <input type="checkbox" name="active" />
              Xác nhận kho đang hoạt động
            </label>
          )}
          {editor === 'new' && (
            <p className="text-body-sm text-text-secondary">
              Mã kho tự cấp và không thể đổi. Để trống khu vực để dùng dạng
              KHO-001.
            </p>
          )}
        </Modal>
      )}
      {toast}
    </>
  )
}
