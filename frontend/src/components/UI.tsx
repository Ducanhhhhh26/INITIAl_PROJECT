import type { ComponentProps, ReactNode } from 'react'
export function Icon({
  name,
  className = 'text-[18px]',
}: {
  name: string
  className?: string
}) {
  return (
    <span className={'symbol ' + className} aria-hidden="true">
      {name}
    </span>
  )
}
export function Brand({ login = false }: { login?: boolean }) {
  return (
    <span className="flex items-center gap-2 overflow-hidden">
      <span
        className={
          'rounded-md bg-primary grid place-items-center text-on-primary shrink-0 ' +
          (login ? 'size-9' : 'size-8')
        }
      >
        <Icon
          name="deployed_code"
          className={login ? 'text-[20px]' : 'text-[18px]'}
        />
      </span>
      <span className="text-headline-md">SupplyFlow</span>
    </span>
  )
}
export function Select({
  compact = false,
  options,
  ...props
}: ComponentProps<'select'> & {
  compact?: boolean
  options: { label: string; value: string }[]
}) {
  return (
    <select
      {...props}
      className={
        'border border-border rounded-md focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ' +
        (compact
          ? 'py-1.5 pl-2.5 pr-8 bg-page-bg text-label-md'
          : 'pl-3 pr-8 py-2 bg-card-bg text-body-sm')
      }
    >
      {options.map(({ label, value }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  )
}
export function Card({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <article
      className={
        'min-w-0 bg-card-bg border border-border rounded-lg p-4 sm:p-6 shadow-sm flex flex-col justify-between gap-4 ' +
        className
      }
    >
      {children}
    </article>
  )
}
