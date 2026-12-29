import { RestDashboard } from '../features/dashboard/RestDashboard'
import { Purchasing } from '../features/purchasing/Purchasing'
import { StockInput } from '../features/stockInput/StockInput'
import { Inventory } from '../features/inventory/Inventory'
import { Users } from '../features/users/Users'
import { actor, useStore, setSession as mockSession } from '../mocks/store'
import { allowed, home } from './permissions'
import { Warehouses } from '../features/warehouses/Warehouses'
import { Products } from '../features/products/Products'
import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { services } from '../api/services'
import { apiClient } from '../api/client'
import { currentSession, clearSession, preview } from '../api/master'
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
  const [session, setSession] = useState(currentSession)
  const [warning, warn] = useState('')

  useEffect(() => {
    if (!session) return
    function expire() {
      if (currentSession !== session) return
      clearSession()
      setSession(undefined)
      warn('Phiên đã hết hạn. Hãy đăng nhập lại.')
    }
    const timer = setTimeout(
      expire,
      Math.max(0, Date.parse(session.expiresAt) - Date.now()),
    )
    const interceptor = apiClient.interceptors.response.use(
      undefined,
      (e: unknown) => {
        if (
          isAxiosError(e) &&
          e.response?.status === 401 &&
          e.config?.headers.Authorization === 'Bearer ' + session.accessToken
        )
          expire()
        return Promise.reject(e)
      },
    )
    return () => {
      clearTimeout(timer)
      apiClient.interceptors.response.eject(interceptor)
    }
  }, [session])

  const user = preview
    ? actor()
    : session && { id: session.userId, role: session.role }
  async function logout() {
    if (preview) return changeSession()
    if (!session) return
    try {
      await services.logout(session)
    } catch {
      if (currentSession === session)
        warn('Không thể xác nhận đăng xuất. Hãy thử lại.')
      return
    }
    if (currentSession === session) {
      clearSession()
      setSession(undefined)
      warn('')
    }
  }
  const start = user ? (preview ? home(user.role) : '/products') : '/login'
  const admin = user?.role === 'ADMIN'
  function changeSession(id?: string) {
    warn('')
    if (!preview) {
      setSession(currentSession)
      return
    }
    mockSession(id)
    refresh((n) => n + 1)
  }
  const implemented: Record<string, React.ReactNode> = {
    ...(!preview
      ? {
          '/suppliers': <Purchasing key="vendors" />,
          '/purchase-orders': <Purchasing orders key="orders" />,
        }
      : {}),
    '/products': <Products admin={admin} />,
    '/warehouses': <Warehouses admin={admin} />,
    '/users': <Users />,
    '/inventory': <Inventory />,
    '/stock/in': <StockInput key={'in' + user?.id} direction="IN" />,
    '/stock/out': <StockInput key={'out' + user?.id} direction="OUT" />,
    '/stock/movements': <Inventory history />,
    '/dashboard': preview ? <Dashboard /> : <RestDashboard />,
  }
  const forbidden = (
    <section role="alert" className="panel p-6">
      <h2 className="text-headline-md">403 · Không có quyền truy cập</h2>
      <p>Vai trò hiện tại không được phép mở trang này.</p>
    </section>
  )
  return (
    <>
      {warning && (
        <p role="alert" className="panel p-3">
          {warning}
        </p>
      )}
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
              <AppLayout onLogout={logout} />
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
                  : (implemented[path] ?? (
                      <PlaceholderPage
                        title={
                          preview
                            ? title
                            : title +
                              ' · Chưa có API, chỉ xem trong chế độ preview'
                        }
                      />
                    ))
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
    </>
  )
}
