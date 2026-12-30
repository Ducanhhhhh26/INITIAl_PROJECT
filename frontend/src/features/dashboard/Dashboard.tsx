import { actor } from '../../mocks/store'
import { type ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { Card, Icon, Select } from '../../components/UI'
import type { Scope } from '../../layouts/AppLayout'
import {
  previewDashboard,
  warehouseOptions,
  periods,
} from '../../mocks/dashboard'
import { TrendChart } from './TrendChart'
import { RecentMovements, StockAlerts } from './StockPanels'

export function Metric({
  label,
  value,
  icon,
  tone,
  children,
}: {
  label: ReactNode
  value: number
  icon: string
  tone: string
  children: ReactNode
}) {
  return (
    <Card>
      <header className="flex items-center justify-between gap-2 text-label-md text-text-secondary">
        {label}
        <span className={'p-2 rounded-md inline-flex ' + tone}>
          <Icon name={icon} className="text-[20px]" />
        </span>
      </header>
      <div className="flex items-baseline justify-between gap-2 text-body-sm text-text-secondary tabular-nums">
        <span className="text-headline-lg text-text-primary">
          {value.toLocaleString('vi-VN')}
        </span>
        {children}
      </div>
    </Card>
  )
}
export function Dashboard() {
  const canOperate = actor()?.role === 'MANAGER'
  const {
    warehouse,
    setWarehouse,
    period,
    setPeriod,
    unit,
    setUnit,
    showPeriod,
    setShowPeriod,
  } = useOutletContext<Scope>()
  const data = previewDashboard(warehouse, period, unit)
  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Select
            aria-label="Lọc theo kho"
            options={warehouseOptions()}
            value={warehouse}
            onChange={(e) => setWarehouse(e.target.value)}
          />
          <Select
            aria-label="Khoảng thời gian"
            options={periods}
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value)
              setShowPeriod(true)
            }}
          />
        </div>
        {canOperate && (
          <div className="flex flex-col w-full sm:w-auto sm:flex-row items-stretch gap-2 text-label-lg">
            <Link
              to="/stock/out"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-card-bg hover:bg-surface-subtle border border-border rounded-md"
            >
              <Icon name="north_east" />
              Tạo phiếu xuất kho
            </Link>
            <Link
              to="/stock/in"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary hover:bg-primary-hover text-on-primary rounded-md"
            >
              <Icon name="south_west" />
              Tạo phiếu nhập kho
            </Link>
          </div>
        )}
      </section>
      <section
        aria-label="Chỉ số vận hành chính"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <Metric
          label="Tổng SKU đang hoạt động"
          value={data.active}
          icon="inventory_2"
          tone="bg-primary-tint text-primary"
        >
          <span className="text-label-md text-on-success-tint bg-success-tint px-2 py-0.5 rounded-full">
            +{data.added} tháng này
          </span>
        </Metric>
        <Metric
          label="Số kho đang vận hành"
          value={data.cities.length}
          icon="warehouse"
          tone="bg-surface-subtle text-text-primary"
        >
          <span>{data.cities.join(' · ')}</span>
        </Metric>
        <Metric
          label="SKU dưới định mức tối thiểu"
          value={data.low}
          icon="warning"
          tone="bg-warning-tint text-warning"
        >
          <span className="text-label-md text-on-warning-tint bg-warning-tint px-2 py-0.5 rounded-full">
            {data.low ? 'Cần bổ sung' : 'Đủ tồn'}
          </span>
        </Metric>
        <Metric
          label={
            <button
              className="text-left hover:text-primary"
              aria-pressed={showPeriod}
              title={
                showPeriod
                  ? 'Xem phiếu hôm nay'
                  : 'Xem phiếu đã ghi sổ trong kỳ'
              }
              onClick={() => setShowPeriod(!showPeriod)}
            >
              {showPeriod
                ? 'Phiếu đã ghi sổ trong kỳ'
                : 'Phiếu nhập / xuất hôm nay'}
            </button>
          }
          value={showPeriod ? data.posted : data.inbound + data.outbound}
          icon="swap_horiz"
          tone="bg-success-tint text-success"
        >
          <span aria-live="polite">
            {showPeriod
              ? periods.find((p) => p.value === period)?.label
              : `${data.inbound} nhập · ${data.outbound} xuất`}
          </span>
        </Metric>
      </section>
      <section
        className={
          canOperate
            ? 'grid grid-cols-1 xl:grid-cols-3 gap-6'
            : 'grid grid-cols-1 xl:grid-cols-2 gap-6'
        }
      >
        <TrendChart chart={data.chart} unit={unit} onChange={setUnit} />
        {canOperate && <RecentMovements data={data} />}
      </section>
      {canOperate && <StockAlerts data={data} />}
    </>
  )
}
