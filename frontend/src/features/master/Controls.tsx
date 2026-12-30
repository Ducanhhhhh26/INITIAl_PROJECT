import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Icon, Select } from '../../components/UI'
import { Problem, asProblem } from '../../api/problem'
import './master.css'
export function useList<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    setError('')
    setData(undefined)
    load()
      .then((value) => {
        if (active) setData(value)
      })
      .catch((e) => {
        if (active) {
          const p = asProblem(e)
          setError(p.status + ' · ' + p.message)
        }
      })
    return () => {
      active = false
    }
  }, [load, revision])
  const reload = () => setRevision((n) => n + 1)
  const state = error ? (
    <div role="alert" className="panel p-6 text-error">
      {error}{' '}
      <button className="link" onClick={reload}>
        Thử lại
      </button>
    </div>
  ) : (
    <p role="status" className="panel p-6">
      Đang tải dữ liệu…
    </p>
  )
  return { data, state, reload }
}
export function usePage<T>(rows: T[], size: number) {
  const [target, setIndex] = useState<number | { match: (row: T) => boolean }>(
    0,
  )
  const index =
    typeof target === 'number'
      ? target
      : Math.floor(rows.findIndex(target.match) / size)
  const count = Math.ceil(rows.length / size)
  const page = Math.max(0, Math.min(index, count - 1))
  const start = page * size
  const go = (i: number) => setIndex(i)
  const pager = rows.length > 0 && (
    <footer className="flex flex-wrap justify-between gap-2 p-4 items-center text-body-sm text-text-secondary border-t border-border">
      Hiển thị {start + 1}–{Math.min(start + size, rows.length)} trên{' '}
      {rows.length}
      <div className="flex items-center gap-1">
        <button
          className="secondary"
          disabled={!page}
          onClick={() => go(page - 1)}
        >
          Trước
        </button>
        {Array.from(
          { length: Math.min(count, 3) },
          (_, i) => Math.max(0, Math.min(page - 1, count - 3)) + i,
        ).map((i) => (
          <button
            key={i}
            aria-current={page === i ? 'page' : undefined}
            className={page === i ? 'primary' : 'secondary'}
            onClick={() => go(i)}
          >
            {i + 1}
          </button>
        ))}
        <button
          className="secondary"
          disabled={page + 1 >= count}
          onClick={() => go(page + 1)}
        >
          Sau
        </button>
      </div>
    </footer>
  )
  return {
    items: rows.slice(start, start + size),
    reset: () => go(0),
    show: (match: (row: T) => boolean) => setIndex({ match }),
    last: (total: number) => go(Math.floor(total / size)),
    pager,
  }
}
export function Search({
  label,
  value,
  change,
}: {
  label: string
  value: string
  change: (s: string) => void
}) {
  return (
    <label className="relative flex items-center max-w-full">
      <Icon
        name="search"
        className="absolute left-3 text-[18px] text-text-secondary"
      />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => change(e.target.value)}
        className="field pl-10! w-72 max-w-full"
      />
    </label>
  )
}
export function Filter({
  title,
  values,
  value,
  change,
}: {
  title: string
  values: string[]
  value: string
  change: (s: string) => void
}) {
  return (
    <Select
      aria-label={title}
      value={value}
      onChange={(e) => change(e.target.value)}
      options={['', ...values].map((v) => ({ value: v, label: v || title }))}
    />
  )
}
export function Table({
  headers,
  children,
  pager,
  empty,
}: {
  headers: string[]
  children: ReactNode
  pager: ReactNode
  empty: boolean
}) {
  return (
    <div className="panel min-w-0 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="master-table">
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
      {empty && (
        <p className="p-8 text-center text-text-secondary">
          Không có dữ liệu phù hợp.
        </p>
      )}
      {pager}
    </div>
  )
}
export function Actions({
  view,
  edit,
  label = 'Chỉnh sửa',
}: {
  view: () => void
  edit?: () => void
  label?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        className="icon-btn"
        aria-label="Thao tác"
        onClick={() => ref.current?.showModal()}
      >
        <Icon name="more_vert" />
      </button>
      <dialog
        ref={ref}
        aria-label="Thao tác"
        className="modal w-64"
        onClick={(e) => {
          if (e.target === ref.current) ref.current.close()
        }}
      >
        <div className="flex flex-col gap-2">
          <button
            className="secondary"
            onClick={() => {
              ref.current?.close()
              view()
            }}
          >
            Xem chi tiết
          </button>
          {edit && (
            <button
              className="secondary"
              onClick={() => {
                ref.current?.close()
                edit()
              }}
            >
              <Icon name="edit" />
              {label}
            </button>
          )}
          <button onClick={() => ref.current?.close()}>Đóng</button>
        </div>
      </dialog>
    </>
  )
}
const Errors = createContext<Problem | undefined>(undefined)
export function Field({
  name,
  label,
  value = '',
  readOnly = false,
}: {
  name: string
  label: string
  value?: string
  readOnly?: boolean
}) {
  const error = useContext(Errors)
  const invalid = error?.field === name
  return (
    <label>
      {label}
      <input
        className="field"
        name={name}
        defaultValue={value}
        autoComplete="off"
        readOnly={readOnly}
        aria-invalid={invalid}
        aria-describedby={invalid ? name + '-error' : undefined}
      />
      {invalid && (
        <span
          id={name + '-error'}
          role="alert"
          className="text-error text-body-sm"
        >
          {error.message}
        </span>
      )}
    </label>
  )
}
export function Modal({
  title,
  close,
  submit,
  children,
  confirm,
}: {
  title: string
  close: () => void
  submit?: (data: FormData) => Promise<void>
  children: ReactNode
  confirm?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const saving = useRef(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const [pending, setPending] = useState<FormData>()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className="modal w-[480px]"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <form
        className="grid gap-4"
        onInput={() => setProblem(undefined)}
        onSubmit={async (e) => {
          e.preventDefault()
          if (saving.current || !submit) return
          const form = e.currentTarget
          const data = pending ?? new FormData(form)
          if (confirm && !pending) {
            setPending(data)
            return
          }
          saving.current = true
          setBusy(true)
          setProblem(undefined)
          try {
            await submit(data)
          } catch (e) {
            const p = asProblem(e)
            saving.current = false
            setProblem(p)
            setBusy(false)
            setPending(undefined)
            if (p.field) {
              const input = form.elements.namedItem(p.field)
              if (input instanceof HTMLElement)
                requestAnimationFrame(() => input.focus())
            }
          }
        }}
      >
        <h2 className="text-headline-md">{title}</h2>
        <fieldset className="grid gap-4 min-w-0" disabled={busy || !!pending}>
          <Errors.Provider value={problem}>{children}</Errors.Provider>
        </fieldset>
        {problem && !problem.field && (
          <p role="alert" className="text-error">
            {problem.message}
          </p>
        )}
        {pending && (
          <p
            role="alert"
            className="text-on-warning-tint bg-warning-tint p-3 rounded-md"
          >
            {confirm}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={close}
          >
            {submit ? 'Hủy' : 'Đóng'}
          </button>
          {submit && (
            <button className="primary" disabled={busy}>
              {busy ? 'Đang lưu…' : pending ? 'Xác nhận' : 'Lưu'}
            </button>
          )}
        </div>
      </form>
    </dialog>
  )
}
export function Toast({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="fixed z-40 bottom-5 right-5 max-w-[90vw] rounded-md bg-sidebar-bg text-on-sidebar px-4 py-3 text-body-md shadow-lg"
    >
      {message}
    </div>
  )
}
export function useToast() {
  const [message, set] = useState('')
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return {
    toast: message && <Toast message={message} />,
    notify: (s: string) => {
      set(s)
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => set(''), 3000)
    },
  }
}
