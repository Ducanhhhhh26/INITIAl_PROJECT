import { useCallback, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { currentSession, master } from '../../api/master'
import { collect, siteLabel } from '../../api/catalog'
import { services, type Dashboard } from '../../api/services'
import type { Scope } from '../../layouts/AppLayout'
import { Card, Icon, Select } from '../../components/UI'
import { useList } from '../master/Controls'
import { midnight, stockTime } from '../inventory/stock'
import { Metric } from './Dashboard'
import { TrendChart } from './TrendChart'
import { StockAlerts, RecentMovements } from './StockPanels'

const periods = [
  { value: '7', label: '7 ngày qua' },
  { value: '30', label: '30 ngày qua' },
  { value: 'month', label: 'Tháng này' },
  { value: 'custom', label: 'Tùy chọn' },
]
const dayMs = 86400000
function dateAt(offset: number) {
  return new Date(Date.now() + 7 * 3600000 + offset * dayMs)
    .toISOString()
    .slice(0, 10)
}

export function RestDashboard() {
  const { warehouse, setWarehouse } = useOutletContext<Scope>()
  const [period, setPeriod] = useState('7')
  const [first, setFirst] = useState(dateAt(-6))
  const [last, setLast] = useState(dateAt(0))
  const [revision, setRevision] = useState(0)
  const sites = useList(useCallback(() => collect(master.warehouses.list), []))
  if (!sites.data) return sites.state
  const manager = currentSession?.role === 'MANAGER'
  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 min-w-0 [&_select]:max-w-full">
          <Select
            aria-label="Lọc theo kho"
            value={warehouse}
            options={[
              { label: 'Tất cả kho (' + sites.data.length + ')', value: 'all' },
              ...sites.data.map((w) => ({ value: w.id, label: siteLabel(w) })),
            ]}
            onChange={(e) => setWarehouse(e.target.value)}
          />
          <Select
            aria-label="Khoảng thời gian"
            value={period}
            options={periods}
            onChange={(e) => {
              const p = e.target.value
              setPeriod(p)
              if (p !== 'custom') {
                setFirst(
                  p === 'month'
                    ? dateAt(0).slice(0, 8) + '01'
                    : dateAt(1 - Number(p)),
                )
                setLast(dateAt(0))
              }
            }}
          />
          {period === 'custom' && (
            <>
              <label>
                Từ ngày
                <input
                  className="field"
                  type="date"
                  value={first}
                  onChange={(e) => setFirst(e.target.value)}
                />
              </label>
              <label>
                Đến ngày
                <input
                  className="field"
                  type="date"
                  value={last}
                  onChange={(e) => setLast(e.target.value)}
                />
              </label>
            </>
          )}
          <button
            className="icon-btn"
            aria-label="Làm mới"
            onClick={() => setRevision((n) => n + 1)}
          >
            <Icon name="refresh" />
          </button>
        </div>
        {manager && (
          <div className="flex flex-col w-full sm:w-auto sm:flex-row gap-2">
            <Link className="secondary" to="/stock/out">
              <Icon name="north_east" />
              Tạo phiếu xuất kho
            </Link>
            <Link className="primary" to="/stock/in">
              <Icon name="south_west" />
              Tạo phiếu nhập kho
            </Link>
          </div>
        )}
      </section>
      {!first || !last || first > last ? (
        <p role="alert" className="panel p-4">
          Chọn ngày bắt đầu không sau ngày kết thúc.
        </p>
      ) : (
        <Results
          key={[warehouse, first, last, revision].join('/')}
          warehouse={warehouse}
          first={first}
          last={last}
          manager={manager}
        />
      )}
    </>
  )
}

function Results({
  warehouse,
  first,
  last,
  manager,
}: {
  warehouse: string
  first: string
  last: string
  manager: boolean
}) {
  const load = useCallback(
    () =>
      services.dashboard(currentSession!, {
        warehouseId: warehouse === 'all' ? undefined : warehouse,
        from: midnight(first),
        to: midnight(last, true),
      }),
    [warehouse, first, last],
  )
  const { data, state } = useList(load)
  const [selection, choose] = useState('')
  if (!data) return state
  if (!data.warehouseCount)
    return <p className="panel p-6">Không có kho trong phạm vi được cấp.</p>
  const { counts, warehouses, purchaseOrders: po } = data
  const incoming = warehouses.reduce((sum, w) => sum + w.inbound, 0)
  const outgoing = warehouses.reduce((sum, w) => sum + w.outbound, 0)
  const options = [...new Set(data.trend.map((d) => d.unit))].map((value) => ({
    value,
    label: 'ĐVT: ' + value,
  }))
  const unit = selection || options[0]?.value || ''
  const chart = series(data, unit, first, last)
  return (
    <>
      <section
        aria-label="Chỉ số vận hành chính"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <Metric
          label="Tổng SKU"
          value={counts.skuCount}
          icon="inventory_2"
          tone="bg-primary-tint text-primary"
        >
          <span>{counts.productCount} sản phẩm</span>
        </Metric>
        <Metric
          label="Số kho"
          value={data.warehouseCount}
          icon="warehouse"
          tone="bg-surface-subtle text-text-primary"
        >
          <span>{counts.outOfStockSkuCount} SKU hết hàng</span>
        </Metric>
        <Metric
          label="SKU dưới định mức tối thiểu"
          value={counts.lowStockSkuCount}
          icon="warning"
          tone="bg-warning-tint text-warning"
        >
          <span>Hiện tại</span>
        </Metric>
        <Metric
          label="Phiếu đã ghi sổ trong kỳ"
          value={incoming + outgoing}
          icon="swap_horiz"
          tone="bg-success-tint text-success"
        >
          <span>
            {incoming} nhập · {outgoing} xuất
          </span>
        </Metric>
      </section>
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <TrendChart
          chart={chart}
          options={options}
          unit={unit}
          onChange={choose}
        />
        {manager ? (
          <RecentMovements
            data={{
              movements: data.recent.map((m) => ({
                key: m.id,
                id: m.documentCode,
                code: m.warehouse + ' · ' + m.warehouseCode,
                product: m.sku + ' · ' + m.product,
                amount:
                  (m.direction === 'IN' ? '+' : '−') +
                  m.quantity +
                  ' ' +
                  m.unit,
                time: stockTime(m.postedAt),
              })),
            }}
          />
        ) : (
          <Totals data={data} />
        )}
      </section>
      <section
        className={
          'grid grid-cols-1 gap-6 ' +
          (manager ? 'lg:grid-cols-3' : 'lg:grid-cols-2')
        }
      >
        {manager && <Totals data={data} />}
        <Card>
          <h2 className="text-title-md">Đơn mua hiện tại</h2>
          {Object.entries({
            Nháp: po.DRAFT,
            'Chờ duyệt': po.PENDING_APPROVAL,
            'Đã duyệt': po.APPROVED,
            'Đã nhận': po.RECEIVED,
          }).map(([label, n]) => (
            <div className="flex justify-between" key={label}>
              {label}
              <strong>{n}</strong>
            </div>
          ))}
        </Card>
        <Card>
          <h2 className="text-title-md">Sản phẩm biến động nhiều nhất</h2>
          {!data.topProducts.length && <p>Chưa có giao dịch trong kỳ.</p>}
          {data.topProducts.map((p) => (
            <div className="flex justify-between gap-2" key={p.productId}>
              <span className="break-all">{p.product}</span>
              <strong className="shrink-0">{p.movementCount} lượt</strong>
            </div>
          ))}
        </Card>
      </section>
      {manager && (
        <StockAlerts
          data={{
            low: counts.lowStockSkuCount,
            total: data.alerts.length,
            alerts: data.alerts.map((a) => ({
              ...a,
              key: a.warehouseId + a.skuId,
            })),
          }}
        />
      )}
    </>
  )
}
function Totals({ data }: { data: Dashboard }) {
  return (
    <Card>
      <h2 className="text-title-md">Tồn hiện tại theo đơn vị</h2>
      {!data.inventory.length && <p>Chưa phát sinh tồn kho.</p>}
      {data.inventory.map((v) => (
        <div
          key={v.unit}
          className="flex flex-wrap justify-between gap-2 break-all"
        >
          <span>{v.unit}</span>
          <strong>{BigInt(v.quantity).toLocaleString('vi-VN')}</strong>
        </div>
      ))}
    </Card>
  )
}
function series(data: Dashboard, unit: string, first: string, last: string) {
  const values = data.trend.filter((v) => v.unit === unit)
  const days = new Map(values.map((v) => [v.day, v]))
  const count = (Date.parse(last) - Date.parse(first)) / dayMs + 1
  const labels =
    values.length && count <= 92
      ? Array.from({ length: count }, (_, i) =>
          new Date(Date.parse(first) + i * dayMs).toISOString().slice(0, 10),
        )
      : values.map((v) => v.day)
  return labels.map((date) => {
    const record = days.get(date)
    return {
      day: date
        .split('-')
        .reverse()
        .slice(0, count > 365 ? 3 : 2)
        .join('/'),
      inbound: Number(record?.inbound ?? 0),
      outbound: Number(record?.outbound ?? 0),
    }
  })
}
