import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { Icon, Select } from '../../components/UI'
import type { Scope } from '../../layouts/AppLayout'
import { siteLabel } from '../../api/catalog'
import { preview } from '../../api/master'
import { warehouseOptions } from '../../mocks/dashboard'
import { Modal, Search, Table, useList, usePage } from '../master/Controls'
import {
  matches,
  number,
  readStock,
  type Records,
  type StockRow,
} from './records'
import { pairKey, stockLevel, stockTime } from './stock'
import { History } from './History'
import './inventory.css'

export function Inventory({ history = false }: { history?: boolean }) {
  const { warehouse, setWarehouse } = useOutletContext<Scope>()
  const [params, setParams] = useSearchParams()
  const requested = params.get('warehouseId')
  const options = preview
    ? warehouseOptions()
    : [warehouse, requested]
        .filter(Boolean)
        .map((id) => ({ id: id === 'all' ? undefined : id!, value: id! }))
  const target = requested ? options.find((o) => o.id === requested) : undefined
  useEffect(() => {
    if (target?.value) {
      setWarehouse(target.value)
      setParams(
        (prev) => {
          prev.delete('warehouseId')
          return prev
        },
        { replace: true },
      )
    }
  }, [target?.value, setWarehouse, setParams])
  if (requested && !target)
    return (
      <div role="alert" className="panel p-6 text-error">
        403 · Kho nằm ngoài phạm vi được cấp.
      </div>
    )
  const id = options.find((o) => o.value === warehouse)?.id
  return (
    <StockScreen
      key={warehouse}
      history={history}
      warehouseId={target?.id ?? id}
    />
  )
}
function StockScreen({
  history,
  warehouseId,
}: {
  history: boolean
  warehouseId?: string
}) {
  const load = useCallback(() => readStock(warehouseId), [warehouseId])
  const { data, state } = useList(load)
  if (!data) return state
  return (
    <div
      className={
        'inventory grid min-w-0 grid-cols-1 gap-6 ' +
        (history ? 'movement-log' : 'balances')
      }
    >
      {history ? (
        <History data={data} siteFilter={<SiteFilter data={data} />} />
      ) : (
        <Balances data={data} />
      )}
    </div>
  )
}
function SiteFilter({ data }: { data: Records }) {
  const { warehouse, setWarehouse } = useOutletContext<Scope>()
  return (
    <Select
      aria-label="Kho hàng"
      options={
        preview
          ? warehouseOptions().map((o) =>
              o.value === 'all'
                ? { ...o, label: 'Tất cả kho được phân quyền' }
                : o,
            )
          : [
              { value: 'all', label: 'Tất cả kho được phân quyền' },
              ...data.warehouses.map((w) => ({
                value: w.id,
                label: siteLabel(w),
              })),
            ]
      }
      value={warehouse}
      onChange={(e) => setWarehouse(e.target.value)}
    />
  )
}
function Level({ row }: { row: StockRow }) {
  const tone =
    row.lowStock === null
      ? 'bg-surface-subtle text-text-secondary'
      : row.onHand === 0
        ? 'bg-error-tint text-on-error-tint'
        : row.lowStock
          ? 'bg-warning-tint text-on-warning-tint'
          : 'bg-success-tint text-on-success-tint'
  return (
    <>
      {!preview && row.onHand === 0 && row.lowStock === null && (
        <span className="badge bg-error-tint text-on-error-tint">Hết hàng</span>
      )}
      <span className={'badge whitespace-nowrap ' + tone}>
        {stockLevel(row)}
      </span>
    </>
  )
}
function historyUrl(row: StockRow) {
  return (
    '/stock/movements?' +
    new URLSearchParams({ warehouseId: row.warehouseId, skuId: row.skuId })
  )
}
const levels = [
  ['', 'Tất cả mức tồn'],
  ['low', 'Dưới định mức'],
  ['Sắp hết hàng', 'Sắp hết hàng'],
  ['Hết hàng', 'Hết hàng'],
  ['Đủ tồn', 'Đủ tồn'],
  ['Chưa cấu hình', 'Chưa cấu hình'],
].map(([value, label]) => ({ value, label }))
function Balances({ data }: { data: Records }) {
  const [params, updateParams] = useSearchParams()
  const [level, setLevel] = useState(params.get('level') === 'low' ? 'low' : '')
  const [product, setProduct] = useState('')
  const [detail, show] = useState<StockRow>()
  const [q, search] = useState('')
  const matching = data.balances.filter(
    (row) => (!product || row.productId === product) && matches(row, q),
  )
  const rows = matching.filter(
    (row) =>
      !level ||
      (level === 'low'
        ? row.lowStock
        : level === 'Hết hàng' && !preview
          ? row.onHand === 0
          : level === stockLevel(row)),
  )
  const page = usePage(rows, 5)
  return (
    <>
      <section className="panel toolbar p-4">
        <Search
          label="Tìm SKU hoặc sản phẩm…"
          value={q}
          change={(v) => {
            search(v)
            page.reset()
          }}
        />
        <SiteFilter data={data} />
        <Select
          aria-label="Sản phẩm"
          options={[
            { label: 'Tất cả sản phẩm', value: '' },
            ...data.products.map((p) => ({
              label: p.name + ' · ' + p.productCode,
              value: p.id,
            })),
          ]}
          value={product}
          onChange={(e) => {
            setProduct(e.target.value)
            page.reset()
          }}
        />
        <Select
          aria-label="Trạng thái tồn kho"
          options={levels}
          value={level}
          onChange={(e) => {
            setLevel(e.target.value)
            if (params.has('level')) updateParams({}, { replace: true })
            page.reset()
          }}
        />
        <span className="badge bg-warning-tint text-on-warning-tint sm:ml-auto">
          {matching.filter((b) => b.lowStock).length} SKU dưới định mức
        </span>
      </section>
      <Table
        headers={[
          'Mã SKU',
          'Tên sản phẩm',
          'Kho hàng',
          'Tồn khả dụng',
          'Định mức tối thiểu',
          'ĐVT',
          'Trạng thái',
          'Biến động gần nhất',
          'Thao tác',
        ]}
        empty={!rows.length}
        pager={page.pager}
      >
        {page.items.map((row) => (
          <tr key={pairKey(row)}>
            <td>
              <button
                className="text-left text-primary hover:underline"
                onClick={() => show(row)}
              >
                {row.sku}
              </button>
            </td>
            <td className="text-body-md">{row.product}</td>
            <td>{row.warehouse}</td>
            <td
              className={
                'text-right text-label-lg ' +
                (row.onHand === 0
                  ? 'text-error'
                  : row.lowStock
                    ? 'text-warning'
                    : '')
              }
            >
              {number(row.onHand)}
            </td>
            <td className="text-right">
              {row.minimumStock === null ? '—' : number(row.minimumStock)}
            </td>
            <td>{row.unit}</td>
            <td>
              <Level row={row} />
            </td>
            <td className="text-text-secondary">
              {row.last ? stockTime(row.last) : '—'}
            </td>
            <td>
              <div className="flex justify-end">
                <button
                  className="icon-btn"
                  aria-label={'Chi tiết ' + row.sku}
                  onClick={() => show(row)}
                >
                  <Icon name="visibility" />
                </button>
                <Link
                  className="icon-btn"
                  aria-label={'Lịch sử ' + row.sku}
                  to={historyUrl(row)}
                >
                  <Icon name="history" />
                </Link>
              </div>
            </td>
          </tr>
        ))}
      </Table>
      {detail && (
        <Modal title="Chi tiết tồn kho" close={() => show(undefined)}>
          <div>
            <p className="font-mono text-mono-sm text-primary">{detail.sku}</p>
            <h3 className="text-title-md">{detail.product}</h3>
            <p>{detail.warehouse}</p>
          </div>
          <div className="rounded-md bg-page-bg p-4 grid gap-2">
            <p>
              Tồn khả dụng ·{' '}
              <strong>
                {number(detail.onHand)} {detail.unit}
              </strong>
            </p>
            <p>
              Định mức tối thiểu ·{' '}
              {detail.minimumStock === null
                ? 'Chưa cấu hình'
                : number(detail.minimumStock) + ' ' + detail.unit}
            </p>
            <div>
              <Level row={detail} />
            </div>
            <p>
              Biến động gần nhất · {detail.last ? stockTime(detail.last) : '—'}
            </p>
          </div>
          <Link className="link" to={historyUrl(detail)}>
            Xem lịch sử biến động
          </Link>
        </Modal>
      )}
    </>
  )
}
