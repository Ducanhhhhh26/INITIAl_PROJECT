import { Link } from 'react-router-dom'
import { Card } from '../../components/UI'
import type { Preview } from '../../mocks/dashboard'
export function StockAlerts({
  data,
}: {
  data: {
    low: number
    alerts: (Omit<Preview['alerts'][number], 'min'> & { min: number | null })[]
    total?: number
  }
}) {
  return (
    <section className="bg-card-bg border border-border rounded-lg overflow-hidden shadow-sm">
      <header className="px-gutter-lg py-gutter-md border-b border-border flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <h2 className="text-title-md text-text-primary">
            {data.total === undefined
              ? 'Cảnh báo SKU sắp hết hàng'
              : 'Cảnh báo tồn kho'}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-warning-tint text-on-warning-tint text-label-md tabular-nums">
            {data.total === undefined
              ? data.low + ' SKU'
              : data.low + ' SKU dưới ngưỡng'}
          </span>
        </div>
        <Link
          to="/inventory?level=low"
          className="text-label-md text-primary hover:text-primary-hover inline-flex items-center gap-1"
        >
          Xem tồn dưới ngưỡng
          <span className="symbol text-[16px]" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      </header>
      {!data.alerts.length && <p className="p-4">Không có cảnh báo tồn kho.</p>}
      <div className="overflow-x-auto">
        <table className="min-w-[960px] w-full text-left border-collapse">
          <thead className="bg-page-bg border-b border-border">
            <tr>
              <th
                scope="col"
                className="px-gutter-md py-3 text-label-md text-text-primary"
              >
                Mã SKU
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3 text-label-md text-text-primary"
              >
                Tên sản phẩm
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3 text-label-md text-text-primary"
              >
                Kho hàng
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3 text-label-md text-text-primary text-right"
              >
                Tồn khả dụng
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3 text-label-md text-text-primary text-right"
              >
                Định mức tối thiểu
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3 text-label-md text-text-primary"
              >
                ĐVT
              </th>
              <th
                scope="col"
                className="px-gutter-md py-3 text-label-md text-text-primary"
              >
                Trạng thái
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.alerts.map((row) => (
              <tr
                key={row.key}
                className="hover:bg-page-bg transition-colors duration-state-change"
              >
                <td className="px-gutter-md py-3 font-mono text-mono-sm text-text-primary">
                  {row.sku}
                </td>
                <td className="px-gutter-md py-3 text-body-md text-text-primary">
                  {row.product}
                </td>
                <td className="px-gutter-md py-3 text-body-sm text-text-secondary">
                  {row.name}
                </td>
                <td
                  className={
                    row.qty
                      ? 'px-gutter-md py-3 text-label-lg text-warning text-right tabular-nums'
                      : 'px-gutter-md py-3 text-label-lg text-error text-right tabular-nums'
                  }
                >
                  {row.qty}
                </td>
                <td className="px-gutter-md py-3 text-body-md text-text-secondary text-right tabular-nums">
                  {row.min ?? 'Chưa cấu hình'}
                </td>
                <td className="px-gutter-md py-3 text-body-sm text-text-secondary">
                  {row.unit}
                </td>
                <td className="px-gutter-md py-3">
                  <span
                    className={
                      row.qty
                        ? 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-warning-tint text-on-warning-tint text-label-md'
                        : 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-tint text-on-error-tint text-label-md'
                    }
                  >
                    {row.qty ? 'Sắp hết hàng' : 'Hết hàng'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
export function RecentMovements({
  data,
}: {
  data: Pick<Preview, 'movements'>
}) {
  return (
    <Card>
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-title-md">Biến động tồn kho gần đây</h2>
        <Link
          to="/stock/movements"
          className="text-label-md text-primary hover:text-primary-hover"
        >
          Xem tất cả
        </Link>
      </header>
      <ul className="divide-y divide-border flex-1">
        {!data.movements.length && <li>Chưa có giao dịch trong kỳ.</li>}
        {data.movements.map((m) => (
          <li
            key={m.key}
            className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
          >
            <div className="flex flex-col min-w-0">
              <div className="flex flex-wrap items-center gap-1">
                <span className="font-mono text-mono-sm">{m.id}</span>
                <span className="text-label-sm text-text-secondary">
                  · {m.code}
                </span>
              </div>
              <span
                className="text-body-sm text-text-secondary truncate"
                title={m.product}
              >
                {m.product}
              </span>
            </div>
            <div className="flex flex-col items-end shrink-0 tabular-nums">
              <span
                className={
                  'text-label-md ' +
                  (m.amount.startsWith('+')
                    ? 'text-on-success-tint'
                    : 'text-on-error-tint')
                }
              >
                {m.amount}
              </span>
              <span className="text-body-sm text-text-secondary">{m.time}</span>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}
