import { allowed, home } from '../routes/permissions'
import { currentSession, preview } from '../api/master'
import { actor } from '../mocks/store'
import { Link, NavLink } from 'react-router-dom'
import { Brand, Icon } from '../components/UI'
import { groups, workspacePages } from '../routes/workspacePages'

export function Sidebar({
  collapsed,
  toggle,
  close,
}: {
  collapsed: boolean
  toggle: () => void
  close: () => void
}) {
  const user = preview ? actor() : currentSession
  if (!user) return null
  const pages = workspacePages.filter((p) => allowed(p.path, user.role))
  return (
    <aside
      className={
        'flex flex-col justify-between bg-sidebar-bg text-on-sidebar border-r border-sidebar-border min-h-dvh shrink-0 ' +
        (collapsed ? 'w-18' : 'w-60')
      }
    >
      <div>
        <div className="h-16 px-4 border-b border-sidebar-border flex items-center justify-between gap-2">
          {!collapsed && (
            <Link to={preview ? home(user.role) : '/products'} onClick={close}>
              <Brand />
            </Link>
          )}
          <button
            aria-label={
              collapsed
                ? 'Mở rộng thanh điều hướng'
                : 'Thu gọn thanh điều hướng'
            }
            onClick={toggle}
            className="p-1.5 rounded-md text-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-hover"
          >
            <Icon name={collapsed ? 'menu' : 'menu_open'} />
          </button>
        </div>
        <nav aria-label="Điều hướng chính" className="p-3 flex flex-col gap-5">
          {groups
            .filter((g) => pages.some((p) => p.group === g))
            .map((group) => (
              <div key={group}>
                {!collapsed && (
                  <div className="px-3 mb-1.5 text-label-sm text-sidebar-muted uppercase">
                    {group}
                  </div>
                )}
                <ul className="flex flex-col gap-1">
                  {pages
                    .filter((page) => page.group === group)
                    .map(({ path, title, icon }) => (
                      <li key={path}>
                        <NavLink
                          to={path}
                          title={title}
                          aria-label={title}
                          onClick={close}
                          className={({ isActive }) =>
                            'flex items-center gap-2 px-3 py-2 rounded-md text-label-lg ' +
                            (isActive
                              ? 'bg-primary text-on-primary'
                              : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar')
                          }
                        >
                          <Icon name={icon} />
                          {!collapsed && title}
                        </NavLink>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
        </nav>
      </div>
      <div className="p-3 border-t border-sidebar-border">
        <div className="px-3 py-2 rounded-md bg-sidebar-hover flex items-center gap-2 text-body-sm text-sidebar-muted">
          <span className="size-2 rounded-full bg-success" />
          {!collapsed && (preview ? 'Dữ liệu mô phỏng' : 'Dữ liệu REST')}
        </div>
      </div>
    </aside>
  )
}
