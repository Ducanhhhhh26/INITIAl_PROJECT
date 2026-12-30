import { useCallback, useRef, useState } from 'react'
import { apiClient } from '../../api/client'
import {
  collect,
  restResource,
  siteLabel,
  type Row,
  type Name,
  type Rename,
  type Query,
  type Page,
} from '../../api/catalog'
import { currentSession, master } from '../../api/master'
import { asProblem } from '../../api/problem'
import { useList, usePage } from '../master/Controls'

type Supplier = Row & Name & { supplierCode: string }
const vendorLabel = (v: Supplier) => v.name + ' · ' + v.supplierCode
type Line = { id?: string; skuId: string; quantity: number }
const labels = {
  DRAFT: 'Nháp',
  PENDING_APPROVAL: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  RECEIVED: 'Đã nhận',
}
type Order = {
  orderCode: string
  id: string
  status: keyof typeof labels
  warehouseId: string
  supplierId?: string
  version: number
  items: Line[]
}

async function load(orders: boolean) {
  const session = currentSession!
  const headers = { Authorization: 'Bearer ' + session.accessToken }
  const suppliers = restResource<Supplier, Name, Rename>(session, '/suppliers')
  const staff = session.role === 'STAFF'
  const [vendors, sites, skus, rows] = await Promise.all([
    staff ? [] : collect(suppliers.list),
    orders ? collect(master.warehouses.list) : [],
    orders ? collect(master.skus.list) : [],
    orders
      ? collect(
          async (p: Query) =>
            (
              await apiClient.get<Page<Order>>('/purchase-orders', {
                params: p,
                headers,
              })
            ).data,
        )
      : [],
  ])
  return {
    headers,
    suppliers,
    vendors,
    sites,
    skus,
    rows,
    staff,
    admin: session.role === 'ADMIN',
  }
}
export function Purchasing({ orders = false }: { orders?: boolean }) {
  const fetchData = useCallback(() => load(orders), [orders])
  const { data, state, reload } = useList(fetchData)
  const [notice, notify] = useState('')
  return (
    <>
      {notice && (
        <p className="panel p-4 break-all" role="status">
          {notice}
        </p>
      )}
      {data ? (
        <Workspace
          data={data}
          orders={orders}
          done={(text) => {
            notify(text)
            reload()
          }}
        />
      ) : (
        state
      )}
    </>
  )
}

function Workspace({
  data,
  orders,
  done,
}: {
  data: Awaited<ReturnType<typeof load>>
  orders: boolean
  done: (s: string) => void
}) {
  const { vendors, sites, skus, rows, admin, staff, headers } = data
  const [vendor, setVendor] = useState<Supplier>()
  const [dirty, setDirty] = useState(false)
  const [order, setOrder] = useState<Order>()
  const [lines, setLines] = useState<Line[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const [search, setSearch] = useState('')
  const match = (s: string) =>
    s.toLowerCase().includes(search.trim().toLowerCase())
  const site = (id: string) => {
    const w = sites.find((w) => w.id === id)
    return w ? siteLabel(w) : '—'
  }
  const supplier = (id?: string) => {
    const v = vendors.find((v) => v.id === id)
    return v ? vendorLabel(v) : ''
  }
  const page = usePage(
    rows.filter((o) =>
      match(
        [
          site(o.warehouseId),
          supplier(o.supplierId),
          o.orderCode,
          labels[o.status],
        ].join(' '),
      ),
    ),
    10,
  )
  const list = usePage(
    vendors.filter((v) => match(vendorLabel(v))),
    10,
  )
  const editable = !staff && (!order || order.status === 'DRAFT')
  const path = '/purchase-orders'
  async function run(work: () => Promise<string>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      done(await work())
    } catch (e) {
      const p = asProblem(e)
      setError(p.status + ' · ' + p.message)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function select(o?: Order) {
    setDirty(false)
    setOrder(o)
    setLines(o?.items ?? [])
    setError('')
  }
  const action =
    order?.status === 'DRAFT'
      ? 'submissions'
      : order?.status === 'PENDING_APPROVAL'
        ? 'approvals'
        : 'receipts'
  const caption = {
    submissions: 'Trình duyệt',
    approvals: 'Duyệt đơn',
    receipts: 'Nhận đủ hàng',
  }[action]
  const header = (
    <input
      className="field"
      type="search"
      placeholder={
        orders ? 'Tìm theo kho, mã đơn hoặc trạng thái' : 'Tìm nhà cung cấp'
      }
      value={search}
      onChange={(e) => {
        setSearch(e.target.value)
        page.reset()
        list.reset()
      }}
    />
  )
  return (
    <fieldset disabled={busy} className="grid min-w-0 gap-5">
      {error && (
        <p role="alert" className="panel p-4 text-error">
          {error}
        </p>
      )}
      {busy && <p role="status">Đang xử lý…</p>}
      {!orders ? (
        <section className="panel p-4 grid gap-4 min-w-0">
          {admin && (
            <form
              key={vendor?.id}
              className="flex flex-wrap gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                const name = String(
                  new FormData(e.currentTarget).get('name'),
                ).trim()
                void run(async () => {
                  if (vendor)
                    await data.suppliers.update(vendor.id, {
                      name,
                      version: vendor.version,
                    })
                  else await data.suppliers.create({ name })
                  return 'Đã lưu nhà cung cấp.'
                })
              }}
            >
              <label className="flex-1 min-w-0">
                Tên nhà cung cấp
                <input
                  className="field"
                  required
                  name="name"
                  defaultValue={vendor?.name}
                />
              </label>
              <button className="primary">
                {vendor ? 'Lưu thay đổi' : 'Thêm nhà cung cấp'}
              </button>
              {vendor && (
                <span className="font-mono">{vendor.supplierCode}</span>
              )}
              {vendor && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setVendor(undefined)}
                >
                  Hủy
                </button>
              )}
            </form>
          )}
          {header}
          {!list.items.length && <p>Không có nhà cung cấp.</p>}
          {list.items.map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between border-t border-border pt-3 gap-3"
            >
              <span className="break-all">
                <span>{v.name}</span> · {v.supplierCode}
              </span>
              {admin && (
                <button className="secondary" onClick={() => setVendor(v)}>
                  Sửa
                </button>
              )}
            </div>
          ))}
          {list.pager}
        </section>
      ) : (
        <>
          <section className="panel p-4 grid min-w-0 gap-3">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-title-md">
                {staff ? 'Đơn chờ nhận' : 'Đơn mua hàng'}
              </h2>
              {!staff && (
                <button className="secondary" onClick={() => select()}>
                  Tạo đơn mới
                </button>
              )}
            </div>
            {header}
            {!page.items.length && <p>Không có đơn phù hợp.</p>}
            {page.items.map((o) => (
              <button
                key={o.id}
                className="flex flex-wrap text-left gap-3 border-t border-border py-3 items-center"
                onClick={() => select(o)}
              >
                <strong>{o.orderCode}</strong>
                <span>
                  {site(o.warehouseId)} · {o.items.length} SKU
                </span>
                <span className="break-all">{supplier(o.supplierId)}</span>
                <span className="badge bg-primary-tint ml-auto">
                  {labels[o.status]}
                </span>
              </button>
            ))}
            {page.pager}
          </section>
          {(order || !staff) && (
            <section className="panel p-4 grid gap-4 min-w-0">
              <h2 className="text-title-md break-all">
                {order
                  ? labels[order.status] + ' · ' + order.orderCode
                  : 'Lập đơn mua'}
              </h2>
              <form
                onChange={() => setDirty(true)}
                key={order?.id ?? 'new'}
                className="grid min-w-0 gap-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  const fields = new FormData(e.currentTarget)
                  const body = {
                    warehouseId: fields.get('warehouse'),
                    supplierId: fields.get('supplier'),
                    items: lines.map(({ skuId, quantity }) => ({
                      skuId,
                      quantity,
                    })),
                  }
                  void run(async () => {
                    if (order)
                      await apiClient.put(
                        path + '/' + order.id,
                        { ...body, version: order.version },
                        { headers },
                      )
                    else await apiClient.post(path, body, { headers })
                    return 'Đã lưu đơn nháp.'
                  })
                }}
              >
                <fieldset disabled={!editable} className="grid gap-3 min-w-0">
                  <label>
                    Kho nhận
                    <select
                      required
                      name="warehouse"
                      className="field"
                      defaultValue={order?.warehouseId}
                    >
                      <option value="">Chọn kho</option>
                      {sites.map((w) => (
                        <option key={w.id} value={w.id}>
                          {siteLabel(w)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!staff && (
                    <label>
                      Nhà cung cấp
                      <select
                        required
                        name="supplier"
                        className="field"
                        defaultValue={order?.supplierId}
                      >
                        <option value="">Chọn nhà cung cấp</option>
                        {vendors.map((v) => (
                          <option key={v.id} value={v.id}>
                            {vendorLabel(v)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {lines.map((l, i) => (
                    <div className="flex flex-wrap gap-2" key={i}>
                      <select
                        aria-label={'SKU dòng ' + (i + 1)}
                        className="field min-w-0 flex-1"
                        required
                        value={l.skuId}
                        onChange={(e) =>
                          setLines(
                            lines.map((v, j) =>
                              j === i ? { ...v, skuId: e.target.value } : v,
                            ),
                          )
                        }
                      >
                        <option value="">Chọn SKU</option>
                        {skus.map((s) => (
                          <option
                            key={s.id}
                            disabled={lines.some(
                              (other) => other !== l && other.skuId === s.id,
                            )}
                            value={s.id}
                          >
                            {s.code} · {s.unit}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label={'Số lượng dòng ' + (i + 1)}
                        className="field max-w-28"
                        type="number"
                        min="1"
                        max={Number.MAX_SAFE_INTEGER}
                        step="1"
                        required
                        value={l.quantity || ''}
                        onChange={(e) =>
                          setLines(
                            lines.map((v, j) =>
                              j === i
                                ? { ...v, quantity: Number(e.target.value) }
                                : v,
                            ),
                          )
                        }
                      />
                      {editable && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => {
                            setDirty(true)
                            setLines(lines.filter((_, j) => i !== j))
                          }}
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  ))}
                  {editable && (
                    <div className="flex gap-2 flex-wrap">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          setDirty(true)
                          setLines([...lines, { skuId: '', quantity: 1 }])
                        }}
                      >
                        Thêm dòng
                      </button>
                      <button className="primary" disabled={!lines.length}>
                        Lưu nháp
                      </button>
                    </div>
                  )}
                </fieldset>
              </form>
              {order && order.status !== 'RECEIVED' && (
                <button
                  disabled={dirty}
                  className="primary"
                  onClick={() => {
                    if (
                      !window.confirm(
                        caption +
                          ' cho đơn ' +
                          order.orderCode +
                          ' theo nội dung đã lưu?',
                      )
                    )
                      return
                    void run(async () => {
                      const payload = {
                        version: order.version,
                        ...(action === 'receipts'
                          ? {
                              items: order.items.map((l) => ({
                                purchaseOrderItemId: l.id,
                                quantity: l.quantity,
                              })),
                            }
                          : {}),
                      }
                      const result = await apiClient.post(
                        path + '/' + order.id + '/' + action,
                        payload,
                        { headers },
                      )
                      return action === 'receipts'
                        ? 'Đã nhập kho · Phiếu ' + result.data.documentCode
                        : 'Đã cập nhật trạng thái đơn.'
                    })
                  }}
                >
                  {caption}
                </button>
              )}
            </section>
          )}
        </>
      )}
    </fieldset>
  )
}
