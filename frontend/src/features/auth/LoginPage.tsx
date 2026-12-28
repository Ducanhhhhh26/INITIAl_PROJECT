import { useState } from 'react'
import visual from '../../assets/login_logistics_visual.jpg'
import { Brand } from '../../components/UI'
import { account, loginContent, demoLogin } from '../../mocks/account'
import { services } from '../../api/services'
import { activate, preview } from '../../api/master'
import { isAxiosError } from 'axios'
export function LoginPage({ onLogin }: { onLogin: (id: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const [username, setUsername] = useState(preview ? account.username : '')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState(false)
  const [visible, setVisible] = useState(false)
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <main className="flex flex-col justify-between p-gutter-lg sm:p-gutter-xl bg-card-bg">
        <header>
          <Brand login />
        </header>
        <section className="w-full max-w-md mx-auto my-auto py-gutter-xl">
          <div className="mb-gutter-lg">
            <h1 className="text-headline-lg text-text-primary mb-gutter-xs">
              Đăng nhập hệ thống
            </h1>
            <p className="text-body-md text-text-secondary">
              Truy cập nền tảng quản lý kho vận và chuỗi cung ứng nội bộ.
            </p>
          </div>
          <div
            id="auth-error-banner"
            hidden={!error}
            role="alert"
            className="mb-gutter-md p-gutter-md rounded-md bg-error-tint border border-error flex items-start gap-gutter-sm"
          >
            <span
              className="symbol text-[20px] text-error shrink-0 mt-0.5"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-label-md text-on-error-tint">
                Đăng nhập không thành công
              </span>
              <span
                id="auth-error-text"
                className="text-body-sm text-on-error-tint"
              >
                {offline
                  ? 'Không thể đăng nhập. Kiểm tra kết nối API và dữ liệu nhập.'
                  : 'Tên đăng nhập hoặc mật khẩu không chính xác.'}
              </span>
            </div>
          </div>
          <form
            id="login-form"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault()
              setSubmitted(true)
              setError(false)
              if (username.trim() && password.trim()) {
                if (!preview) {
                  if (busy) return
                  setBusy(true)
                  try {
                    const session = await services.login({
                      username: username.trim(),
                      password,
                    })
                    activate(session, username.trim())
                    onLogin(session.userId)
                  } catch (err) {
                    setOffline(
                      !isAxiosError(err) || err.response?.status !== 401,
                    )
                    setError(true)
                  } finally {
                    setBusy(false)
                  }
                  return
                }
                const id = demoLogin({ username, password })
                if (id) onLogin(id)
                else setError(true)
              }
            }}
            className="flex flex-col gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="username"
                className="text-label-md text-text-primary"
              >
                Tên đăng nhập
              </label>
              <div className="relative flex items-center">
                <span
                  className="symbol text-[18px] text-text-secondary absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  person
                </span>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder={preview ? account.username : 'Tên đăng nhập'}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value)
                    setError(false)
                  }}
                  aria-invalid={submitted && !username.trim()}
                  aria-describedby="username-error"
                  className="w-full pl-10 pr-gutter-md py-2.5 bg-card-bg text-text-primary placeholder:text-text-muted border border-border rounded-md text-body-md focus:border-primary focus:ring-2 focus:ring-primary-tint focus:outline-none transition-colors duration-state-change"
                />
              </div>
              <span
                id="username-error"
                hidden={!submitted || !!username.trim()}
                role="alert"
                className="text-body-sm text-error"
              >
                Vui lòng nhập tên đăng nhập.
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="password"
                className="text-label-md text-text-primary"
              >
                Mật khẩu
              </label>
              <div className="relative flex items-center">
                <span
                  className="symbol text-[18px] text-text-secondary absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  id="password"
                  name="password"
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Dùng chuỗi thử, không nhập mật khẩu thật"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError(false)
                  }}
                  aria-invalid={submitted && !password.trim()}
                  aria-describedby="password-error"
                  className="w-full pl-10 pr-11 py-2.5 bg-card-bg text-text-primary placeholder:text-text-muted border border-border rounded-md text-body-md focus:border-primary focus:ring-2 focus:ring-primary-tint focus:outline-none transition-colors duration-state-change"
                />
                <button
                  id="toggle-password"
                  type="button"
                  aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setVisible(!visible)}
                  className="absolute right-2.5 p-1 text-text-secondary hover:text-text-primary rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span
                    id="toggle-password-icon"
                    className="symbol text-[20px]"
                    aria-hidden="true"
                  >
                    {visible ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
              <span
                id="password-error"
                hidden={!submitted || !!password.trim()}
                role="alert"
                className="text-body-sm text-error"
              >
                Mật khẩu không được để trống.
              </span>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="mt-gutter-sm w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 bg-primary hover:bg-primary-hover text-on-primary rounded-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="text-label-lg">Đăng nhập</span>
              <span className="symbol text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </form>
          <div className="mt-gutter-lg pt-gutter-md border-t border-border flex items-center justify-between gap-gutter-sm">
            <span className="text-body-sm text-text-secondary">
              Tài khoản được cấp bởi Quản trị viên hệ thống.
            </span>
            <button
              hidden={!preview}
              id="demo-error-btn"
              onClick={() => setError(!error)}
              type="button"
              className="text-label-md text-primary hover:text-primary-hover shrink-0"
            >
              {error ? 'Ẩn trạng thái lỗi' : 'Thử trạng thái lỗi'}
            </button>
          </div>
        </section>
        <footer className="flex items-center justify-between text-text-secondary">
          <span className="text-body-sm">{loginContent.copyright}</span>
          <span className="font-mono text-mono-sm">
            {preview ? loginContent.version : 'SupplyFlow · WMS'}
          </span>
        </footer>
      </main>
      <aside className="hidden lg:flex flex-col justify-between bg-sidebar-bg text-on-sidebar p-gutter-xl relative overflow-hidden border-l border-sidebar-border">
        <div className="relative z-10 flex items-center justify-between">
          <span className="inline-flex items-center gap-gutter-xs px-3 py-1 rounded-full bg-sidebar-hover border border-sidebar-border text-label-md text-on-sidebar">
            <span
              className="w-2 h-2 rounded-full bg-success"
              aria-hidden="true"
            ></span>
            {preview ? 'Preview · Dữ liệu mô phỏng' : 'Quản lý danh mục'}
          </span>
          <span className="font-mono text-mono-sm text-sidebar-muted">
            ERP · WMS
          </span>
        </div>
        <div className="relative z-10 my-auto flex flex-col gap-gutter-lg max-w-lg mx-auto">
          <div className="rounded-lg overflow-hidden border border-sidebar-border bg-sidebar-hover shadow-lg">
            <img
              src={visual}
              alt="Minh họa hệ thống kho vận và chuỗi cung ứng SupplyFlow"
              className="w-full h-80 object-cover"
            />
          </div>
          <div className="flex flex-col gap-gutter-sm">
            <h2 className="text-headline-md text-on-sidebar text-balance">
              {preview
                ? 'Kiểm soát tồn kho chính xác trên từng mã SKU'
                : 'Quản lý sản phẩm và kho hàng'}
            </h2>
            <p className="text-body-md text-sidebar-muted text-pretty">
              {preview
                ? 'Theo dõi nhập xuất kho, cảnh báo định mức tối thiểu và truy vết lịch sử biến động minh bạch theo thời gian thực.'
                : 'Tra cứu sản phẩm, mã SKU và kho hàng theo quyền được cấp.'}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-gutter-md pt-gutter-md border-t border-sidebar-border">
            {(preview
              ? loginContent.facts
              : [
                  ['SKU', 'Mã vạch'],
                  ['Kho', 'Phân quyền'],
                  ['Audit', 'Nhật ký thay đổi'],
                ]
            ).map(([value, label]) => (
              <div key={label} className="flex flex-col gap-1">
                <span className="text-headline-md">{value}</span>
                <span className="text-body-sm text-sidebar-muted">{label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="relative z-10 text-body-sm text-sidebar-muted">
          Phân hệ dành cho Quản trị viên, Quản lý kho và Nhân viên vận hành kho.
        </div>
      </aside>
    </div>
  )
}
