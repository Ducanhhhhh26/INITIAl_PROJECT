import { Link, NavLink, Outlet } from 'react-router-dom'
import { workspacePages } from '../routes/workspacePages'

export function WorkspaceLayout() {
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link className="text-lg font-semibold text-teal-800" to="/dashboard">
            SupplyFlow
          </Link>
          <Link
            className="text-sm font-medium text-teal-800 hover:underline"
            to="/login"
          >
            Đăng nhập
          </Link>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-6 md:grid-cols-[14rem_1fr]">
        <nav
          aria-label="Điều hướng chính"
          className="flex flex-wrap gap-1 md:flex-col"
        >
          {workspacePages.map(({ path, title }) => (
            <NavLink
              key={path}
              to={path}
              end
              className="rounded-md px-3 py-2 text-sm font-medium hover:bg-slate-200 aria-[current=page]:bg-teal-100 aria-[current=page]:text-teal-950"
            >
              {title}
            </NavLink>
          ))}
        </nav>
        <main className="min-w-0 rounded-lg border border-slate-200 bg-white p-6">
          <Outlet />
        </main>
      </div>
    </>
  )
}
