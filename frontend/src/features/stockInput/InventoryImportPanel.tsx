import { useRef, useState } from 'react'
import { message, preview, type Draft, type InputRow } from './draft'
import { limits, parseFile } from './files'
import { usePage } from '../master/Controls'
import { Icon } from '../../components/UI'

type Batch = { rows: InputRow[]; data: ReturnType<typeof preview> }
export function InventoryImportPanel({
  doc,
  apply,
}: {
  doc: Draft
  apply: (rows: InputRow[], signature: string) => Promise<boolean>
}) {
  const [batch, setBatch] = useState<Batch>(),
    [file, setFile] = useState<File>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const ticket = useRef(0),
    locked = useRef(false)
  const data = batch?.data
  const page = usePage(data?.results ?? [], 25)
  function clear() {
    ticket.current++
    setBatch(undefined)
    setFile(undefined)
    setBusy(false)
    setError('')
    page.reset()
  }
  async function load(f: File) {
    clear()
    const request = ticket.current
    setBusy(true)
    setFile(f)
    locked.current = false
    try {
      const rows = await parseFile(f)
      if (request === ticket.current)
        setBatch({ rows, data: preview(doc, rows) })
    } catch (e) {
      if (request === ticket.current) setError(message(e))
    } finally {
      if (request === ticket.current) setBusy(false)
    }
  }
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-3">
        Tải tệp mẫu
        {['xlsx', 'csv'].map((ext) => (
          <a
            key={ext}
            className="link"
            download
            href={'/templates/supplyflow.' + ext}
          >
            {ext.toUpperCase()}
          </a>
        ))}
      </div>
      <label
        className="grid min-w-0 gap-2 justify-items-center text-center cursor-pointer rounded-lg border border-dashed border-primary bg-primary-tint p-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          const f = e.dataTransfer.files[0]
          if (f) void load(f)
        }}
      >
        <Icon name="upload_file" />
        Kéo thả hoặc chọn tệp Excel / CSV
        <input
          className="max-w-full w-full text-body-sm file:mr-2 file:font-semibold"
          type="file"
          accept=".csv,.xlsx"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void load(f)
          }}
        />
        <span className="text-body-sm">
          Tối đa {limits.bytes / 1048576} MB · {limits.rows} dòng · Cột sku hoặc
          barcode và quantity. Định dạng mã là văn bản.
        </span>
      </label>
      {file && (
        <p className="break-all">
          {file.name} · {file.size.toLocaleString('vi-VN')} byte
        </p>
      )}
      {busy && <p role="status">Đang đọc tệp…</p>}
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      {data && (
        <>
          <p role="status" className="font-semibold">
            {data.results.length} dòng ·{' '}
            {data.results.length - data.errors.length} hợp lệ ·{' '}
            {data.errors.length} lỗi · {data.groups.size} SKU
          </p>
          <p>
            Tổng hợp lệ ·{' '}
            {Array.from(
              data.totals,
              ([unit, n]) => n.toLocaleString('vi-VN') + ' ' + unit,
            ).join(' · ') || '—'}
          </p>
          <div className="overflow-auto">
            <table className="w-full text-left text-body-sm">
              <thead>
                <tr>
                  {['Dòng', 'SKU / Mã vạch', 'SL', 'Kiểm tra'].map((h) => (
                    <th className="p-2" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {page.items.map(({ row, error, group }) => (
                  <tr className="border-t border-border" key={row.line}>
                    <td className="p-2">{row.line}</td>
                    <td className="p-2 break-all">
                      {row.sku || group?.sku.code} {row.barcode}
                    </td>
                    <td className="p-2 break-all">{row.quantity}</td>
                    <td
                      className={
                        'p-2 ' + (error ? 'text-error' : 'text-on-success-tint')
                      }
                    >
                      {error || 'Hợp lệ'}
                      {group && group.lines.length > 1 && (
                        <details>
                          <summary>
                            Gộp {group.lines.length} dòng · {group.total}
                          </summary>
                          {group.lines.join(', ')}
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {page.pager}
          {!!data.errors.length && (
            <p role="alert" className="text-error">
              Sửa các dòng lỗi rồi chọn lại tệp.
            </p>
          )}
        </>
      )}
      {file && (
        <div className="flex flex-wrap gap-2">
          <button className="secondary" onClick={clear}>
            Hủy
          </button>
          <button
            className="primary disabled:opacity-50"
            disabled={!batch || !!data?.errors.length}
            onClick={async () => {
              if (locked.current || !batch || batch.data.errors.length) return
              locked.current = true
              if (await apply(batch.rows, batch.data.signature)) clear()
              else {
                setBatch(undefined)
                setError('Hãy kiểm tra lại và chọn tệp lần nữa.')
              }
            }}
          >
            Xác nhận thêm vào phiếu
          </button>
        </div>
      )}
    </div>
  )
}
