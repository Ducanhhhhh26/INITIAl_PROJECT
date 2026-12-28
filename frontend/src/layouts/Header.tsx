import { useRef, useState } from 'react'
import { Icon, Select } from '../components/UI'
import { currentSession, preview } from '../api/master'
import { profile as getProfile } from '../mocks/account'
import { warehouseOptions } from '../mocks/dashboard'
import type { Scope } from './AppLayout'
type Props = Pick<Scope, 'warehouse' | 'setWarehouse'> & {
  title: string
  heading?: string
  open: () => void
  onLogout: () => void
}
export function Header({
  title,
  heading,
  open,
  onLogout,
  warehouse,
  setWarehouse,
}: Props) {
  const account = currentSession
    ? {
        initials: currentSession.username.slice(0, 2).toUpperCase(),
        name: currentSession.username,
        role: currentSession.role,
        roleLabel: currentSession.role,
        email: currentSession.userId,
      }
    : getProfile()
  const [expanded, setExpanded] = useState(false)
  const profile = useRef<HTMLDialogElement>(null)
  return (
    <header className="h-16 bg-card-bg border-b border-border px-4 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-20">
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <button
          aria-label="Mở menu điều hướng"
          onClick={open}
          className="lg:hidden p-1.5 rounded-md border border-border text-text-secondary"
        >
          <Icon name="menu" className="text-[20px]" />
        </button>
        <div className="min-w-0">
          <nav
            aria-label="Đường dẫn"
            className="flex items-center gap-1 text-text-secondary text-body-sm"
          >
            SupplyFlow <Icon name="chevron_right" className="text-[14px]" />
            <span className="truncate text-label-md text-text-primary">
              {title}
            </span>
          </nav>
          <h1 className="text-title-md truncate" title={heading}>
            <span className="sm:hidden">{title}</span>
            <span className="hidden sm:inline">{heading ?? title}</span>
          </h1>
        </div>
      </div>
      <div className="flex items-center gap-4 shrink-0">
        {preview && (
          <div className="hidden sm:flex items-center gap-1">
            <Icon
              name="warehouse"
              className="text-[18px] text-text-secondary"
            />
            <Select
              compact
              aria-label="Phạm vi kho hàng"
              options={warehouseOptions(true)}
              value={warehouse}
              onChange={(e) => setWarehouse(e.target.value)}
            />
          </div>
        )}
        <div
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setExpanded(false)
          }}
        >
          <button
            aria-label="Tài khoản"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-2 py-1 px-2 rounded-md hover:bg-surface-subtle"
          >
            <span className="size-8 rounded-full bg-primary-tint text-on-primary-tint grid place-items-center text-label-md">
              {account.initials}
            </span>
            <span className="hidden md:flex flex-col items-start max-w-36 overflow-hidden">
              <span className="text-label-md">{account.name}</span>
              <span className="text-label-sm text-text-secondary">
                {account.role}
              </span>
            </span>
            <Icon
              name="expand_more"
              className="text-[18px] text-text-secondary"
            />
          </button>
          {expanded && (
            <div className="absolute right-0 mt-2 w-60 break-all bg-card-bg border border-border rounded-lg shadow-lg py-1.5">
              <div className="px-4 py-2 border-b border-border text-label-md">
                {account.email}
                <p className="text-body-sm text-text-secondary">
                  {account.roleLabel}
                </p>
              </div>
              <button
                onClick={() => {
                  setExpanded(false)
                  profile.current?.showModal()
                }}
                className="flex w-full items-center gap-2 px-4 py-2 hover:bg-page-bg text-body-sm"
              >
                <Icon name="person" />
                Thông tin tài khoản
              </button>
              <button
                onClick={onLogout}
                className="flex w-full items-center gap-2 px-4 py-2 text-error hover:bg-error-tint text-body-sm"
              >
                <Icon name="logout" />
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </div>
      <dialog
        ref={profile}
        className="m-auto break-all rounded-lg p-6 backdrop:bg-black/40 text-body-md text-text-primary"
      >
        <h2 className="text-headline-md mb-4">{account.name}</h2>
        {account.email}
        <p>{account.roleLabel}</p>
        <button
          className="text-primary mt-4"
          onClick={() => profile.current?.close()}
        >
          Đóng
        </button>
      </dialog>
    </header>
  )
}
