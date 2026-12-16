import { StockInput } from '../features/stockInput/StockInput'
import { Inventory } from '../features/inventory/Inventory'
import { Users } from '../features/users/Users'
import { actor, useStore, setSession } from '../mocks/store'
import { allowed, home } from './permissions'
import { Warehouses } from '../features/warehouses/Warehouses'
import { Products } from '../features/products/Products'
import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '../layouts/AppLayout'
import { LoginPage } from '../features/auth/LoginPage'
import { Dashboard } from '../features/dashboard/Dashboard'
import { NotFoundPage } from '../pages/NotFoundPage'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { workspacePages } from './workspacePages'

export function AppRoutes() {
  useStore()
  const [, refresh] = useState(0)
  const user = actor()
  const start = user ? home(user.role) : '/login'
  const admin = user?.role === 'ADMIN'
  function changeSession(id?: string) {
    setSession(id)
    refresh((n) => n + 1)
  }
  const implemented: Record<string, React.ReactNode> = {
    '/products': <Products admin={admin} />,
    '/warehouses': <Warehouses admin={admin} />,
    '/users': <Users />,
    '/inventory': <Inventory />,
    '/stock/in': <StockInput key={'in' + user?.id} direction="IN" />,
    '/stock/out': <StockInput key={'out' + user?.id} direction="OUT" />,
    '/stock/movements': <Inventory history />,
    '/dashboard': <Dashboard />,
  }
  const forbidden = (
    <section role="alert" className="panel p-6">
      <h2 className="text-headline-md">403 · Không có quyền truy cập</h2>
      <p>Vai trò hiện tại không được phép mở trang này.</p>
    </section>
  )
  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to={start} replace />
          ) : (
            <LoginPage onLogin={changeSession} />
          )
        }
      />
      <Route
        element={
          user ? (
            <AppLayout onLogout={() => changeSession()} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      >
        <Route index element={<Navigate to={start} replace />} />
        {workspacePages.map(({ path, title }) => (
          <Route
            key={path}
            path={path}
            element={
              !user || !allowed(path, user.role)
                ? forbidden
                : (implemented[path] ?? <PlaceholderPage title={title} />)
            }
          />
        ))}
        <Route
          path="/settings"
          element={admin ? <PlaceholderPage title="Cài đặt" /> : forbidden}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
