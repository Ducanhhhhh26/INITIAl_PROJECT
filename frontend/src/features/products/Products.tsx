import { useState } from 'react'
import { barcodeSvg } from './barcode'
import { collect, type Product, type Sku } from '../../api/catalog'
import { Icon } from '../../components/UI'
import { master } from '../../api/master'
import {
  Actions,
  Field,
  Filter,
  Modal,
  Search,
  Table,
  useList,
  usePage,
  useToast,
} from '../master/Controls'

async function load() {
  const [items, variants] = await Promise.all([
    collect(master.products.list),
    collect(master.skus.list),
  ])
  return { items, variants }
}
type Editor =
  | { type: 'product'; row?: Product }
  | { type: 'sku'; product: Product; row?: Sku; view?: boolean }
function ProductEditor({
  editor,
  close,
  saved,
}: {
  editor: Editor
  close: () => void
  saved: (id: string) => void
}) {
  if (editor.type === 'product') {
    const row = editor.row
    return (
      <Modal
        title={row ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'}
        close={close}
        submit={async (data) => {
          const name = String(data.get('name'))
          const result = row
            ? await master.products.update(row.id, {
                name,
                version: row.version,
              })
            : await master.products.create({ name })
          saved(result.id)
        }}
      >
        <Field name="name" label="Tên sản phẩm *" value={row?.name} />
      </Modal>
    )
  }
  const { row, product, view } = editor
  return (
    <Modal
      title={view ? 'Chi tiết SKU' : row ? 'Chỉnh sửa SKU' : 'Thêm SKU'}
      close={close}
      submit={
        view
          ? undefined
          : async (data) => {
              const body = {
                code: String(data.get('code')),
                barcode: String(data.get('barcode')).trim() || null,
                unit: String(data.get('unit')),
              }
              if (row)
                await master.skus.update(row.id, {
                  ...body,
                  version: row.version,
                })
              else await master.skus.create({ ...body, productId: product.id })
              saved(product.id)
            }
      }
    >
      <p>{product.name}</p>
      <Field
        name="code"
        label="Mã SKU *"
        value={row?.code}
        readOnly={view || !!(row && master.hasHistory(row.id))}
      />
      <Field
        name="unit"
        label="Đơn vị tính *"
        value={row?.unit}
        readOnly={view || !!(row && master.hasHistory(row.id))}
      />
      <Field
        name="barcode"
        label="Mã vạch (tùy chọn)"
        value={row?.barcode ?? ''}
        readOnly={view}
      />
      {view && row?.barcode && <BarcodeLabel value={row.barcode} />}
      {row && master.hasHistory(row.id) && (
        <p>SKU đã phát sinh giao dịch. Giữ nguyên mã và đơn vị tính.</p>
      )}
    </Modal>
  )
}
function BarcodeLabel({ value }: { value: string }) {
  const svg = barcodeSvg(value)
  if (!svg) return <p>Mã chứa ký tự ngoài bộ Code 39 cơ bản.</p>
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  return (
    <a
      className="block text-primary underline"
      href={url}
      download="supplyflow.svg"
    >
      <img className="max-w-full" src={url} alt={'Mã vạch ' + value} />
      Tải mã vạch Code 39 (SVG)
    </a>
  )
}

function Variants({
  product,
  rows,
  edit,
  admin,
}: {
  product: Product
  rows: Sku[]
  edit: (e: Editor) => void
  admin: boolean
}) {
  const [q, setQ] = useState('')
  const [unit, setUnit] = useState('')
  const filtered = rows.filter(
    (s) =>
      (s.code.includes(q.trim().toUpperCase()) ||
        s.barcode?.includes(q.trim())) &&
      (!unit || s.unit === unit),
  )
  const page = usePage(filtered, 5)
  return (
    <aside className="panel min-w-0 break-words scroll-mt-20">
      <header className="border-b border-border p-5 flex items-center justify-between">
        <div className="min-w-0">
          <span className="font-mono text-mono-sm text-text-secondary">
            {product.productCode}
          </span>
          <h2 className="text-title-md mt-1">{product.name}</h2>
        </div>
        {admin && (
          <button
            aria-label="Chỉnh sửa sản phẩm"
            className="icon-btn"
            onClick={() => edit({ type: 'product', row: product })}
          >
            <Icon name="edit" />
          </button>
        )}
      </header>
      <div className="p-4 grid gap-3">
        <div className="flex flex-wrap justify-between items-center gap-1">
          <h3 className="text-title-md">Biến thể SKU ({rows.length})</h3>
          {admin && (
            <button
              className="link"
              onClick={() => edit({ type: 'sku', product })}
            >
              + Thêm SKU
            </button>
          )}
        </div>
        <div className="toolbar">
          <Search
            label="Tìm SKU hoặc mã vạch"
            value={q}
            change={(s) => {
              setQ(s)
              page.reset()
            }}
          />
          <Filter
            title="Tất cả đơn vị"
            values={[...new Set(rows.map((s) => s.unit))]}
            value={unit}
            change={(s) => {
              setUnit(s)
              page.reset()
            }}
          />
        </div>
        {page.items.map((row) => (
          <div
            key={row.id}
            className="bg-page-bg border border-border rounded-md p-3 flex items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <button
                className="font-mono text-mono-sm hover:text-primary break-all text-left"
                onClick={() => edit({ type: 'sku', row, product, view: true })}
              >
                {row.code}
              </button>
              <p className="text-text-secondary text-body-sm">
                {row.barcode && (
                  <span className="block break-all">
                    Mã vạch · {row.barcode}
                  </span>
                )}
                {row.unit}
                {master.hasHistory(row.id) && ' · Đã giao dịch'}
              </p>
            </div>
            {admin && (
              <button
                className="icon-btn"
                aria-label={'Sửa ' + row.code}
                onClick={() => edit({ type: 'sku', row, product })}
              >
                <Icon name="edit" />
              </button>
            )}
          </div>
        ))}
        {!filtered.length && <p>Không có SKU phù hợp.</p>}
      </div>
      {page.pager}
    </aside>
  )
}
export function Products({ admin }: { admin: boolean }) {
  const { data, state, reload } = useList(load)
  const [q, setQ] = useState('')
  const [unit, setUnit] = useState('')
  const [id, select] = useState('')
  const [editor, edit] = useState<Editor>()
  const { toast, notify } = useToast()
  const variants = data?.variants ?? []
  const byProduct = new Map<string, Sku[]>()
  for (const sku of variants) {
    const list = byProduct.get(sku.productId) ?? []
    list.push(sku)
    byProduct.set(sku.productId, list)
  }
  const exactBarcode = q.trim()
    ? variants.find((s) => s.barcode === q.trim())
    : undefined
  const rows = (data?.items ?? []).filter((p) => {
    if (exactBarcode && p.productCode !== q.trim().toUpperCase())
      return (
        p.id === exactBarcode.productId && (!unit || exactBarcode.unit === unit)
      )
    const group = byProduct.get(p.id) ?? []
    return (
      (!unit || group.some((s) => s.unit === unit)) &&
      [
        p.name,
        p.id,
        p.productCode,
        ...group.flatMap((s) => [s.code, s.barcode ?? '']),
      ].some((s) => s.toLowerCase().includes(q.trim().toLowerCase()))
    )
  })
  const page = usePage(rows, 6)
  const selected = page.items.find((p) => p.id === id) ?? page.items[0]
  if (!data) return state
  function view(row: Product) {
    select(row.id)
    if (innerWidth < 1280)
      requestAnimationFrame(() =>
        document.querySelector('main aside')?.scrollIntoView(),
      )
  }
  return (
    <>
      <div className="toolbar">
        <Search
          label="Tìm sản phẩm, SKU hoặc mã vạch"
          value={q}
          change={(s) => {
            setQ(s)
            page.reset()
          }}
        />
        <Filter
          title="Tất cả ĐVT"
          values={[...new Set(variants.map((s) => s.unit))]}
          value={unit}
          change={(s) => {
            setUnit(s)
            page.reset()
          }}
        />
        {admin && (
          <button className="primary" onClick={() => edit({ type: 'product' })}>
            <Icon name="add" />
            Thêm sản phẩm
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 min-w-0">
          <Table
            headers={['Mã SP', 'Tên sản phẩm', 'Số SKU', 'ĐVT', 'Thao tác']}
            pager={page.pager}
            empty={!rows.length}
          >
            {page.items.map((row) => {
              const list = byProduct.get(row.id) ?? []
              return (
                <tr
                  key={row.id}
                  className={
                    row.id === selected?.id ? 'bg-primary-tint/50' : ''
                  }
                >
                  <td>{row.productCode}</td>
                  <td>
                    <button
                      className="text-left text-label-lg hover:text-primary"
                      onClick={() => view(row)}
                    >
                      {row.name}
                    </button>
                  </td>
                  <td>{list.length}</td>
                  <td>
                    {[...new Set(list.map((s) => s.unit))].join(', ') || '—'}
                  </td>
                  <td>
                    <Actions
                      view={() => view(row)}
                      edit={
                        admin ? () => edit({ type: 'product', row }) : undefined
                      }
                    />
                  </td>
                </tr>
              )
            })}
          </Table>
        </div>
        {selected && (
          <Variants
            key={selected.id}
            product={selected}
            rows={byProduct.get(selected.id) ?? []}
            edit={edit}
            admin={admin}
          />
        )}
      </div>
      {editor && (
        <ProductEditor
          editor={editor}
          close={() => edit(undefined)}
          saved={(next) => {
            if (editor.type === 'product' && !editor.row) {
              setUnit('')
              setQ('')
              page.show((item) => item.id === next)
            }
            select(next)
            edit(undefined)
            notify('Đã lưu ' + (editor.type === 'product' ? 'sản phẩm' : 'SKU'))
            reload()
          }}
        />
      )}
      {toast}
    </>
  )
}
