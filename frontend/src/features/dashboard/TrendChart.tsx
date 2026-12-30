import { Card, Select } from '../../components/UI'
import { units, type Preview } from '../../mocks/dashboard'
export function TrendChart({
  chart,
  unit,
  onChange,
  options,
}: {
  chart: Preview['chart']
  options?: { label: string; value: string }[]
  unit: string
  onChange: (unit: string) => void
}) {
  const step = Math.max(
    1,
    Math.ceil(Math.max(...chart.flatMap((d) => [d.inbound, d.outbound])) / 3),
  )
  const scale = 50 / step
  return (
    <Card className="xl:col-span-2">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-title-md">Xu hướng Nhập kho &amp; Xuất kho</h2>
          <p className="text-body-sm text-text-secondary">
            {options
              ? 'Số lượng theo ngày · UTC+7'
              : 'Tổng hợp số lượng theo nhóm đơn vị tính tương thích (7 ngày gần nhất)'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-label-md text-text-secondary">
          <div className="text-text-primary">
            <Select
              compact
              options={options ?? units}
              aria-label="Nhóm đơn vị tính"
              value={unit}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-primary" />
            Nhập kho
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-text-muted" />
            Xuất kho
          </span>
        </div>
      </header>
      {!chart.length ? (
        <p className="text-text-secondary">Chưa có biến động trong kỳ.</p>
      ) : (
        <div className="w-full pt-2 overflow-x-auto">
          <svg
            viewBox={`0 0 ${Math.max(680, chart.length * 86 + 78)} 230`}
            style={{ minWidth: Math.max(520, chart.length * 76) }}
            className="w-full min-w-[520px] h-56 text-[11px] fill-text-secondary"
            role="img"
            aria-label="Biểu đồ cột so sánh nhập kho và xuất kho theo ngày"
          >
            {[3 * step, 2 * step, step, 0].map((value) => (
              <g key={value} transform={`translate(0 ${170 - value * scale})`}>
                <line
                  x1="48"
                  x2={Math.max(660, chart.length * 86 + 58)}
                  className="stroke-border"
                  strokeDasharray={value ? '3 3' : undefined}
                />
                <text x="40" y="4" textAnchor="end">
                  {value.toLocaleString('vi-VN')}
                </text>
              </g>
            ))}
            {chart.map(({ day, inbound, outbound }, i) => (
              <g key={day} transform={`translate(${76 + i * 86} 0)`}>
                <title>
                  {day} · Nhập {inbound} · Xuất {outbound}
                </title>
                <rect
                  y={170 - inbound * scale}
                  width="22"
                  height={inbound * scale}
                  rx="4"
                  className="fill-primary"
                />
                <rect
                  x="26"
                  y={170 - outbound * scale}
                  width="22"
                  height={outbound * scale}
                  rx="4"
                  className="fill-text-muted"
                />
                <text
                  x="24"
                  y="196"
                  textAnchor="middle"
                  className={
                    i === chart.length - 1
                      ? 'fill-text-primary font-semibold'
                      : ''
                  }
                >
                  {day}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </Card>
  )
}
