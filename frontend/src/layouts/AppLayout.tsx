import { preview } from '../api/master'
import { useStore } from '../mocks/store'
import { warehouseOptions, periods, units } from '../mocks/dashboard'
import { useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { workspacePages } from '../routes/workspacePages'
export type Scope = {
  warehouse: string
  setWarehouse: (value: string) => void
  period: string
  setPeriod: (s: string) => void
  unit: string
  setUnit: (s: string) => void
  showPeriod: boolean
  setShowPeriod: (show: boolean) => void
}
export function AppLayout({ onLogout }: { onLogout: () => void }) {
  const drawer = useRef<HTMLDialogElement>(null)
  const [period, setPeriod] = useState(periods[0].value)
  const [unit, setUnit] = useState(units[0].value)
  const [showPeriod, setShowPeriod] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  useStore()
  const [selected, setWarehouse] = useState('all')
  const warehouse =
    !preview || warehouseOptions().some((o) => o.value === selected)
      ? selected
      : 'all'
  const { pathname } = useLocation()
  const page = workspacePages.find((page) => page.path === pathname)
  const close = () => drawer.current?.close()
  return (
    <div className="min-h-dvh flex">
      <div className="hidden lg:flex">
        <Sidebar
          collapsed={collapsed}
          toggle={() => setCollapsed(!collapsed)}
          close={close}
        />
      </div>
      <dialog
        aria-label="Menu"
        ref={drawer}
        className="m-0 max-h-dvh backdrop:bg-black/40"
        onClick={(e) => {
          if (e.target === e.currentTarget) close()
        }}
      >
        <Sidebar collapsed={false} toggle={close} close={close} />
      </dialog>
      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          key={pathname}
          title={
            page?.title ??
            (pathname === '/settings' ? 'Cài đặt' : 'Không tìm thấy trang')
          }
          heading={page?.heading}
          open={() => drawer.current?.showModal()}
          onLogout={onLogout}
          warehouse={warehouse}
          setWarehouse={setWarehouse}
        />
        <main className="flex-1 p-4 sm:p-gutter-lg flex flex-col gap-gutter-lg max-w-[1440px] w-full mx-auto">
          {preview && <small>Preview · Dữ liệu mô phỏng</small>}
          <Outlet
            context={
              {
                warehouse,
                setWarehouse,
                period,
                setPeriod,
                unit,
                setUnit,
                showPeriod,
                setShowPeriod,
              } satisfies Scope
            }
          />
        </main>
      </div>
    </div>
  )
}
