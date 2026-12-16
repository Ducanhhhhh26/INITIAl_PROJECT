import { useRef, useState } from 'react'
import type { Direction } from '../../api/inventory'
import { actor, useStore } from '../../mocks/store'
import { Icon } from '../../components/UI'
import { usePage } from '../master/Controls'
import { BarcodeScanner } from './BarcodeScanner'
import { InventoryImportPanel } from './InventoryImportPanel'
import {
  amount,
  available,
  guard,
  merge,
  message,
  save,
  sites,
  start,
  validate,
  type Draft,
  type InputRow,
} from './draft'

const modes = ['Nhập thủ công', 'Quét mã vạch', 'Import Excel/CSV']
export function StockInput({ direction }: { direction: Direction }) {
  const db = useStore()
  const [doc, setDoc] = useState(() => start(direction, ''))
  const current = useRef(doc)
  const [mode, setMode] = useState(0),
    [notice, setNotice] = useState({ text: '', error: false }),
    [dirty, setDirty] = useState(false)
  const page = usePage(doc.items, 20)
  const warehouses = sites()
  const saved = db.drafts.filter(
    (d) =>
      d.owner === actor()?.id &&
      d.direction === direction &&
      d.status === 'DRAFT' &&
      warehouses.some((w) => w.id === d.warehouseId),
  )
  const stock = available(doc.warehouseId)
  const products = new Map(db.products.map((p) => [p.id, p.name])),
    skus = new Map(db.skus.map((s) => [s.id, s]))
  function change(fn: (d: Draft) => Draft, text: string, modified = true) {
    try {
      const next = fn(current.current)
      current.current = next
      setDoc(next)
      setNotice({ text, error: false })
      setDirty(modified)
      return true
    } catch (e) {
      setNotice({ text: message(e), error: true })
      return false
    }
  }
  function open(next: Draft) {
    if (dirty && !window.confirm('Bỏ các thay đổi chưa lưu?')) return
    if (
      change(
        () => {
          if (next.warehouseId) guard(next)
          return next
        },
        '',
        false,
      )
    ) {
      setMode(0)
      page.reset()
    }
  }
  function add(rows: InputRow[], expected?: string) {
    return change(
      (d) => merge(d, rows, expected),
      expected
        ? 'Đã gộp dữ liệu vào phiếu nháp.'
        : 'Đã thêm ' +
            rows[0].quantity +
            ' · ' +
            (rows[0].sku || rows[0].barcode),
    )
  }
  const ready = warehouses.some((w) => w.id === doc.warehouseId)
  return (
    <>
      <section className="panel grid min-w-0 gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <h2 className="text-title-md">
            {direction === 'OUT' ? 'Phiếu xuất' : 'Phiếu nhập'}{' '}
            <span className="text-primary">· DRAFT</span>
          </h2>
          <button
            className="secondary"
            onClick={() => open(start(direction, ''))}
          >
            <Icon name="add" />
            Phiếu mới
          </button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="min-w-0">
            Kho hàng
            <select
              className="field"
              value={doc.warehouseId}
              disabled={!!doc.items.length || !!doc.version}
              onChange={(e) => open(start(direction, e.target.value))}
            >
              <option value="">Chọn kho</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            Mở bản nháp
            <select
              className="field"
              value={doc.version ? doc.id : ''}
              onChange={(e) =>
                open(
                  saved.find((d) => d.id === e.target.value) ??
                    start(direction, ''),
                )
              }
            >
              <option value="">Phiếu mới</option>
              {saved.map((d) => (
                <option value={d.id} key={d.id}>
                  {warehouses.find((w) => w.id === d.warehouseId)?.name} ·{' '}
                  {d.id.slice(0, 8)} · {d.items.length} SKU
                </option>
              ))}
            </select>
          </label>
        </div>
        {!ready ? (
          <p className="text-text-secondary">
            {warehouses.length
              ? 'Chọn kho để bắt đầu thêm hàng.'
              : 'Không có kho hoạt động trong phạm vi được cấp.'}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {modes.map((label, i) => (
                <button
                  key={label}
                  aria-pressed={mode === i}
                  className={mode === i ? 'primary' : 'secondary'}
                  onClick={() => {
                    setMode(i)
                    setNotice({ text: '', error: false })
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {mode === 0 && (
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  const form = e.currentTarget,
                    values = new FormData(form)
                  if (
                    add([
                      {
                        line: 1,
                        sku: String(values.get('sku')).trim(),
                        quantity: String(values.get('quantity')),
                      },
                    ])
                  )
                    form.reset()
                }}
              >
                <label className="flex-1 min-w-32">
                  Mã SKU
                  <input
                    className="field"
                    name="sku"
                    list="sku-options"
                    placeholder="Tìm mã SKU"
                    required
                  />
                </label>
                <datalist id="sku-options">
                  {db.skus
                    .filter((s) => s.active !== false)
                    .map((s) => (
                      <option key={s.id} value={s.code}>
                        {products.get(s.productId)}
                      </option>
                    ))}
                </datalist>
                <label className="w-28">
                  Số lượng
                  <input
                    className="field"
                    inputMode="numeric"
                    name="quantity"
                    defaultValue="1"
                  />
                </label>
                <button className="primary">Thêm dòng</button>
              </form>
            )}
            {mode === 1 && (
              <BarcodeScanner
                scan={(barcode) => add([{ line: 1, barcode, quantity: '1' }])}
              />
            )}
            {mode === 2 && (
              <InventoryImportPanel key={doc.id} doc={doc} apply={add} />
            )}
          </>
        )}
        {notice.text && (
          <p
            role={notice.error ? 'alert' : 'status'}
            className={
              'break-all rounded-md p-3 ' +
              (notice.error
                ? 'bg-error-tint text-on-error-tint'
                : 'bg-success-tint text-on-success-tint')
            }
          >
            {notice.text}
          </p>
        )}
      </section>
      <section className="panel min-w-0">
        <header className="p-4 flex gap-3 flex-wrap items-center justify-between">
          <h2 className="text-title-md">Hàng hóa · {doc.items.length} SKU</h2>
          <button
            className="primary disabled:opacity-50"
            disabled={!ready || !dirty}
            onClick={() => change(save, 'Đã lưu bản nháp.', false)}
          >
            Lưu nháp
          </button>
        </header>
        {ready &&
          page.items.map((item) => {
            const s = skus.get(item.skuId),
              n = stock.get(item.skuId) ?? 0
            return (
              <div
                className="flex flex-wrap gap-3 items-center border-t border-border p-4"
                key={item.id}
              >
                <div className="flex-1 min-w-36 break-words">
                  <strong>{s?.code}</strong>
                  <p>
                    {s && products.get(s.productId)} · {s?.unit}
                  </p>
                  {direction === 'OUT' && (
                    <p className="text-body-sm text-text-secondary">
                      Khả dụng {n} · Sau xuất {n - item.quantity}
                    </p>
                  )}
                </div>
                <label className="w-28">
                  Số lượng
                  <input
                    className="field"
                    key={item.quantity}
                    defaultValue={item.quantity}
                    inputMode="numeric"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur()
                    }}
                    onBlur={(e) => {
                      const value = e.target.value
                      if (
                        value !== String(item.quantity) &&
                        !change(
                          (d) =>
                            validate({
                              ...d,
                              items: d.items.map((i) =>
                                i.id === item.id
                                  ? { ...i, quantity: amount(value) }
                                  : i,
                              ),
                            }),
                          'Đã sửa số lượng.',
                        )
                      )
                        e.target.value = String(item.quantity)
                    }}
                  />
                </label>
                <button
                  className="icon-btn"
                  aria-label={'Xóa ' + s?.code}
                  onClick={() =>
                    change((d) => {
                      guard(d)
                      return {
                        ...d,
                        items: d.items.filter((i) => i.id !== item.id),
                      }
                    }, 'Đã xóa dòng.')
                  }
                >
                  <Icon name="delete" />
                </button>
              </div>
            )
          })}
        {!doc.items.length && (
          <p className="px-4 pb-4 text-text-secondary">
            Chưa có hàng hóa trên phiếu.
          </p>
        )}
        {page.pager}
        <p className="p-4 border-t border-border text-body-sm text-text-secondary">
          {dirty ? 'Có thay đổi chưa lưu. ' : ''}Bản nháp chỉ lưu trong tab này.
          Chưa ghi sổ, tồn kho giữ nguyên.
        </p>
      </section>
    </>
  )
}
