import { useCallback, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { master } from '../../api/master'
import { Select } from '../../components/UI'
import { Modal, Search, Table, useList, usePage } from '../master/Controls'
import { matches, number, type HistoryRow, type Records } from './records'
import { midnight, stockTime } from './stock'
const directionOptions = [
  { label: 'Tất cả loại biến động', value: '' },
  { label: 'Nhập kho', value: 'IN' },
  { label: 'Xuất kho', value: 'OUT' },
]
function Source({ row }: { row: HistoryRow }) {
  const load = useCallback(
    () => master.inventory.source(row.stockDocumentId),
    [row.stockDocumentId],
  )
  const { data, state } = useList(load)
  if (!data) return state
  const item = data.items.find((i) => i.id === row.stockDocumentItemId)
  if (
    !item ||
    data.status !== 'POSTED' ||
    data.warehouseId !== row.warehouseId ||
    item.skuId !== row.skuId ||
    item.quantity !== row.quantity ||
    data.direction !== row.direction ||
    !data.postedAt ||
    Date.parse(data.postedAt) !== Date.parse(row.postedAt)
  )
    return <p role="alert">Không thể đối chiếu dòng phiếu nguồn.</p>
  return (
    <>
      <div>
        <h3 className="text-title-md">
          {row.reference} · {data.direction === 'IN' ? 'Nhập kho' : 'Xuất kho'}
        </h3>
        <p className="text-text-secondary">
          {stockTime(row.postedAt)} · {row.warehouse}
        </p>
      </div>
      <div className="grid gap-2 rounded-md bg-page-bg p-4">
        <strong>{row.product}</strong>
        <span className="font-mono text-mono-sm break-all">{row.sku}</span>
        <span>
          {data.direction === 'IN' ? '+' : '−'}
          {number(item.quantity)} {row.unit} · Đã ghi sổ
        </span>
      </div>
      <dl className="grid gap-1 text-body-sm">
        {row.postedBy && (
          <>
            <dt>Người ghi sổ</dt>
            <dd className="break-all">
              {row.postedByUsername ?? 'Chưa xác định'}
            </dd>
          </>
        )}
        <dt>Mã phiếu nguồn</dt>
        <dd className="font-mono text-mono-sm break-all">
          {data.documentCode}
        </dd>
        <dt>Mã dòng phiếu</dt>
        <dd className="font-mono text-mono-sm break-all">
          {data.documentCode} · {row.sku}
        </dd>
        {data.purchaseOrderId && (
          <>
            <dt>Đơn mua hàng liên quan</dt>
            <dd className="font-mono text-mono-sm break-all">
              {data.orderCode ?? 'Chưa cập nhật'}
            </dd>
          </>
        )}
      </dl>
    </>
  )
}
export function History({
  data,
  siteFilter,
}: {
  data: Records
  siteFilter: ReactNode
}) {
  const [query, setQuery] = useSearchParams()
  const skuId = query.get('skuId')
  const [q, search] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [type, setType] = useState('')
  const [detail, show] = useState<HistoryRow>()
  const start = from ? Date.parse(midnight(from)) : -Infinity
  const end = to ? Date.parse(midnight(to, true)) : Infinity
  const invalid = start >= end
  const rows = data.movements.filter(
    (m) =>
      (!skuId || m.skuId === skuId) &&
      (!type || type === m.direction) &&
      Date.parse(m.postedAt) >= start &&
      Date.parse(m.postedAt) < end &&
      matches(m, q),
  )
  const page = usePage(rows, 5)
  return (
    <>
      <section className="panel p-4 grid gap-3">
        <div className="toolbar">
          <Search
            label="Tìm chứng từ, SKU, sản phẩm…"
            value={q}
            change={(v) => {
              search(v)
              page.reset()
            }}
          />
          {siteFilter}
          <Select
            aria-label="Loại biến động"
            options={directionOptions}
            value={type}
            onChange={(e) => {
              setType(e.target.value)
              page.reset()
            }}
          />
          <span className="sm:ml-auto text-body-sm text-text-secondary">
            Nhật ký giao dịch bất biến (Chỉ đọc)
          </span>
        </div>
        <div className="toolbar text-label-md text-text-secondary">
          <label>
            Từ ngày{' '}
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value)
                page.reset()
              }}
            />
          </label>
          <label>
            Đến ngày{' '}
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value)
                page.reset()
              }}
            />
          </label>
          <span>UTC+7</span>
          {(from || to) && (
            <button
              className="link"
              onClick={() => {
                setFrom('')
                setTo('')
                page.reset()
              }}
            >
              Bỏ lọc ngày
            </button>
          )}
          {skuId && (
            <button
              aria-label="Bỏ lọc SKU"
              className="badge bg-primary-tint text-on-primary-tint"
              onClick={() => {
                setQuery({})
                page.reset()
              }}
            >
              {data.bySku.get(skuId)?.code ?? 'SKU'} ×
            </button>
          )}
        </div>
        {invalid && (
          <p role="alert" className="text-error">
            Ngày kết thúc phải từ ngày bắt đầu trở đi.
          </p>
        )}
      </section>
      {!invalid && (
        <Table
          headers={[
            'Thời gian',
            'Chứng từ',
            'Kho hàng',
            'Mã SKU',
            'Loại',
            'Thay đổi',
            'ĐVT',
            'Chi tiết',
          ]}
          empty={!rows.length}
          pager={page.pager}
        >
          {page.items.map((row) => (
            <tr key={row.id}>
              <td>{stockTime(row.postedAt)}</td>
              <td>
                <button
                  className="text-primary font-mono text-mono-sm hover:underline text-left"
                  onClick={() => show(row)}
                >
                  {row.reference}
                </button>
              </td>
              <td>{row.warehouse}</td>
              <td className="font-mono text-mono-sm break-all">{row.sku}</td>
              <td>
                <span
                  className={
                    row.direction === 'IN'
                      ? 'badge bg-success-tint text-on-success-tint'
                      : 'badge bg-warning-tint text-on-warning-tint'
                  }
                >
                  {row.direction === 'IN' ? 'Nhập kho' : 'Xuất kho'}
                </span>
              </td>
              <td
                className={
                  row.direction === 'IN'
                    ? 'text-on-success-tint text-label-lg'
                    : 'text-on-error-tint text-label-lg'
                }
              >
                {row.direction === 'IN' ? '+' : '−'}
                {number(row.quantity)}
              </td>
              <td>{row.unit}</td>
              <td>
                <button className="link" onClick={() => show(row)}>
                  Xem
                </button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {detail && (
        <Modal title="Chi tiết biến động" close={() => show(undefined)}>
          <Source row={detail} />
        </Modal>
      )}
    </>
  )
}
