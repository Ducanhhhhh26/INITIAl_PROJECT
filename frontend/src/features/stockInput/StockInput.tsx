import { master, preview as mockMode } from '../../api/master'
import { collect, siteLabel } from '../../api/catalog'
import { asProblem } from '../../api/problem'
import { useList } from '../master/Controls'
import { type RemoteData } from './draft'
import { useCallback, useRef, useState } from 'react'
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
  return mockMode ? (
    <Editor direction={direction} />
  ) : (
    <RestEditor direction={direction} />
  )
}

async function loadRemote(direction: Direction): Promise<RemoteData> {
  if (master.mode !== 'rest') throw Error()
  const api = master
  const [warehouses, products, skus, balances, drafts] = await Promise.all([
    collect(api.warehouses.list),
    collect(api.products.list),
    collect(api.skus.list),
    collect(api.inventory.balances),
    api.documents.drafts(direction),
  ])
  return { warehouses, products, skus, balances, drafts }
}

function RestEditor({ direction }: { direction: Direction }) {
  const load = useCallback(() => loadRemote(direction), [direction])
  const { data, state } = useList(load)
  return data ? <Editor direction={direction} initial={data} /> : state
}

function Editor({
  direction,
  initial,
}: {
  direction: Direction
  initial?: RemoteData
}) {
  const local = useStore()
  const [remote, setRemote] = useState(initial)
  const db = remote ?? local
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const fresh = (warehouse = '') => start(direction, warehouse, remote)
  const [doc, setDoc] = useState(() => fresh())
  const current = useRef(doc)
  const [mode, setMode] = useState(0),
    [notice, setNotice] = useState({ text: '', error: false }),
    [dirty, setDirty] = useState(false)
  const page = usePage(doc.items, 20)
  const warehouses = remote?.warehouses ?? sites()
  const saved =
    remote?.drafts.map((d) => ({ ...d, owner: '', remote, persisted: true })) ??
    local.drafts.filter(
      (d) =>
        d.owner === actor()?.id &&
        d.direction === direction &&
        d.status === 'DRAFT' &&
        warehouses.some((w) => w.id === d.warehouseId),
    )
  const stock = available(doc.warehouseId, remote)
  const products = new Map(
      db.products.map((p) => [p.id, p.name + ' · ' + p.productCode]),
    ),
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
  async function request(work: () => Promise<void>) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    try {
      await work()
    } catch (e) {
      const p = asProblem(e)
      setNotice({ text: p.status + ' · ' + p.message, error: true })
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  function persist(post: boolean) {
    const draft = current.current
    if (
      !remote ||
      draft.status !== 'DRAFT' ||
      (!draft.items.length && (post || !draft.persisted))
    )
      return
    if (post && (dirty || draft !== doc)) return
    if (
      post &&
      !window.confirm(
        'Xác nhận ghi sổ ' +
          (direction === 'IN' ? 'nhập' : 'xuất') +
          ' · ' +
          draft.documentCode +
          ' tại ' +
          warehouses.find((w) => w.id === draft.warehouseId)?.name +
          ' · ' +
          draft.items.length +
          ' SKU? Không thể sửa sau khi ghi sổ.',
      )
    )
      return
    void request(async () => {
      if (master.mode !== 'rest') throw Error()
      const payload = { ...draft, status: 'DRAFT' as const }
      if (!post) {
        const result = await master.documents.save(payload, !!draft.persisted)
        const next = {
          ...remote,
          drafts: [result, ...remote.drafts.filter((d) => d.id !== result.id)],
        }
        setRemote(next)
        change(
          () => ({ ...result, owner: '', persisted: true, remote: next }),
          'Đã lưu bản nháp.',
          false,
        )
        return
      }
      const result = await master.documents.post(payload)
      const text = 'Đã ghi sổ · ' + result.documentCode
      const next = {
        ...remote,
        drafts: remote.drafts.filter((d) => d.id !== result.id),
      }
      setRemote(next)
      change(() => start(direction, '', next), text, false)
      setMode(0)
      page.reset()
      try {
        const refreshed = await loadRemote(direction)
        setRemote(refreshed)
        change(() => start(direction, '', refreshed), text, false)
      } catch {
        setNotice({
          text: text + '. Không tải được tồn mới. Hãy tải lại trang.',
          error: true,
        })
      }
    })
  }
  function reopen(id: string) {
    const selected = saved.find((d) => d.id === id)
    if (!selected) return open(fresh())
    if (!remote) return open(selected)
    void request(async () => {
      const result = await master.inventory.source(id)
      if (result.status !== 'DRAFT') {
        setNotice({ text: 'Phiếu đã ghi sổ.', error: true })
        return
      }
      open({ ...result, owner: '', persisted: true, remote })
    })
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
  async function importRows(rows: InputRow[], signature: string) {
    if (!remote) return add(rows, signature)
    let applied = false
    await request(async () => {
      const refreshed = await loadRemote(direction)
      applied = change(
        (d) => merge({ ...d, remote: refreshed }, rows, signature),
        'Đã gộp dữ liệu vào phiếu nháp.',
      )
      if (applied) setRemote(refreshed)
    })
    return applied
  }

  async function scan(barcode: string) {
    const rows = [{ line: 1, barcode, quantity: '1' }]
    if (!remote) return add(rows)
    let accepted = false
    await request(async () => {
      const result = await master.skus.list({ page: 0, size: 2, barcode })
      const found = result.items[0]
      if (!found || result.totalElements !== 1 || found.barcode !== barcode) {
        setNotice({ text: 'Không tìm thấy mã vạch.', error: true })
        return
      }
      const refreshed = {
        ...remote,
        skus: [
          found,
          ...remote.skus.filter(
            (s) => s.id !== found.id && s.barcode !== barcode,
          ),
        ],
      }
      accepted = change(
        (d) => merge({ ...d, remote: refreshed }, rows),
        'Đã thêm 1 · ' + barcode,
      )
      if (accepted) setRemote(refreshed)
    })
    return accepted
  }
  const ready = warehouses.some((w) => w.id === doc.warehouseId)
  return (
    <fieldset disabled={busy} aria-busy={busy} className="grid min-w-0 gap-6">
      {busy && <p role="status">Đang xử lý…</p>}
      <section className="panel grid min-w-0 gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <h2 className="text-title-md">
            {direction === 'OUT' ? 'Phiếu xuất' : 'Phiếu nhập'}{' '}
            {doc.documentCode} <span className="text-primary">· DRAFT</span>
          </h2>
          <button className="secondary" onClick={() => open(fresh())}>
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
              disabled={!remote && (!!doc.items.length || !!doc.version)}
              onChange={(e) => {
                const warehouseId = e.target.value
                if (remote && (doc.persisted || doc.items.length)) {
                  change((d) => validate({ ...d, warehouseId }), 'Đã đổi kho.')
                } else open(fresh(warehouseId))
              }}
            >
              <option value="">Chọn kho</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {siteLabel(w)}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            Mở bản nháp
            <select
              className="field"
              value={doc.persisted || doc.version ? doc.id : ''}
              onChange={(e) => reopen(e.target.value)}
            >
              <option value="">Phiếu mới</option>
              {saved.map((d) => (
                <option value={d.id} key={d.id}>
                  {warehouses
                    .filter((w) => w.id === d.warehouseId)
                    .map(siteLabel)
                    .join('')}{' '}
                  · {d.documentCode ?? 'Nháp'} · {d.items.length} SKU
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
            {mode === 1 && <BarcodeScanner scan={scan} />}
            {mode === 2 && (
              <InventoryImportPanel key={doc.id} doc={doc} apply={importRows} />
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
            disabled={
              !ready ||
              !dirty ||
              (!!remote && !doc.persisted && !doc.items.length)
            }
            onClick={() =>
              remote ? persist(false) : change(save, 'Đã lưu bản nháp.', false)
            }
          >
            Lưu nháp
          </button>
          {remote && (
            <button
              className="primary disabled:opacity-50"
              disabled={!doc.persisted || dirty || !doc.items.length || !ready}
              onClick={() => persist(true)}
            >
              Ghi sổ
            </button>
          )}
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
          {dirty ? 'Có thay đổi chưa lưu. ' : ''}
          {remote
            ? 'Lưu nháp trước khi ghi sổ.'
            : 'Bản nháp chỉ lưu trong tab này.'}
          {doc.items.length > 0 && 'Chưa ghi sổ, tồn kho giữ nguyên.'}
        </p>
      </section>
    </fieldset>
  )
}
