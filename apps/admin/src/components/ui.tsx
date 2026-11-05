import { useEffect, useId } from 'react'
import type { ButtonHTMLAttributes, ChangeEvent, ReactNode } from 'react'
import { Search, Star, X } from 'lucide-react'
import { humanize } from '../lib/format'

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info'

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

const STATUS_TONE: Record<string, Tone> = {
  ACTIVE: 'success',
  APPROVED: 'success',
  VERIFIED: 'success',
  COMPLETED: 'success',
  SUCCESSFUL: 'success',
  SETTLED: 'success',
  DELIVERED: 'success',
  ACTIONED: 'success',
  RESOLVED_SELLER: 'success',
  PAID: 'info',
  AWAITING_SHIPMENT: 'info',
  LABEL_CREATED: 'info',
  IN_TRANSIT: 'info',
  OUT_FOR_DELIVERY: 'info',
  SCHEDULED: 'info',
  QUEUED: 'info',
  SENT: 'success',
  PARTIAL: 'warning',
  INVITED: 'info',
  RESOLVED_BUYER: 'info',
  RESOLVED_PARTIAL: 'info',
  PENDING: 'warning',
  PENDING_PAYMENT: 'warning',
  REQUESTED: 'warning',
  OPEN: 'warning',
  DRAFT: 'warning',
  RESERVED: 'warning',
  SUSPENDED: 'warning',
  EXPIRED: 'warning',
  RETURN_IN_PROGRESS: 'warning',
  FAILED: 'danger',
  CANCELLED: 'danger',
  REFUNDED: 'danger',
  DISPUTED: 'danger',
  DELIVERY_FAILED: 'danger',
  REMOVED: 'danger',
  BANNED: 'danger',
  REJECTED: 'danger',
  DISABLED: 'danger',
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{humanize(status)}</Badge>
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function Card({
  title,
  description,
  action,
  flush,
  children,
}: {
  title?: string
  description?: string
  action?: ReactNode
  flush?: boolean
  children: ReactNode
}) {
  return (
    <section className={`card${flush ? ' card-flush' : ''}`}>
      {(title || action) && (
        <header className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {action}
        </header>
      )}
      {flush ? children : <div className="card-body">{children}</div>}
    </section>
  )
}

export function StatCard({
  label,
  value,
  hint,
  trend,
  icon,
}: {
  label: string
  value: string
  hint?: string
  trend?: 'up' | 'down'
  icon?: ReactNode
}) {
  return (
    <div className="stat">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {icon && <span className="stat-icon" aria-hidden="true">{icon}</span>}
      </div>
      <span className="stat-value">{value}</span>
      {hint && <span className={`stat-hint${trend ? ` ${trend}` : ''}`}>{hint}</span>}
    </div>
  )
}

export function Button({
  variant = 'secondary',
  size,
  icon,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm'
  icon?: ReactNode
}) {
  const classes = ['btn', `btn-${variant}`, size === 'sm' && 'btn-sm', className].filter(Boolean).join(' ')
  return (
    <button type="button" className={classes} {...rest}>
      {icon}
      {children}
    </button>
  )
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" className={['icon-btn', className].filter(Boolean).join(' ')} aria-label={label} title={label} {...rest}>
      {children}
    </button>
  )
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string; count?: number }[]
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div className="tabs" role="tablist">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={item.id === value}
          className="tab"
          onClick={() => onChange(item.id)}
        >
          {item.label}
          {item.count !== undefined && <span className="tab-count">{item.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <label className="search">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  align?: 'left' | 'right'
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyTitle = 'Nothing here yet',
  emptyText,
}: {
  columns: Column<T>[]
  rows: T[]
  getRowKey: (row: T) => string
  emptyTitle?: string
  emptyText?: string
}) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={column.align === 'right' ? 'num' : undefined}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                <EmptyState title={emptyTitle} text={emptyText} />
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={getRowKey(row)}>
                {columns.map((column) => (
                  <td key={column.key} className={column.align === 'right' ? 'num' : undefined}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {text && <p>{text}</p>}
    </div>
  )
}

export function Notice({ tone = 'danger', children }: { tone?: 'danger' | 'success' | 'info'; children: ReactNode }) {
  return <div className={`notice notice-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>{children}</div>
}

export function Modal({
  open,
  title,
  onClose,
  footer,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
}) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <IconButton label="Close" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

/**
 * A switch that saves as it changes. `onChange` returns false when the save failed, and the switch goes back.
 */
export function Toggle({
  defaultChecked = false,
  label,
  onChange,
}: {
  defaultChecked?: boolean
  label?: string
  onChange?: (checked: boolean) => Promise<boolean> | boolean | void
}) {
  async function handle(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const next = input.checked
    const ok = onChange ? await onChange(next) : true
    if (ok === false) input.checked = !next
  }
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" defaultChecked={defaultChecked} aria-label={label} onChange={handle} />
      <span className="toggle-track" aria-hidden="true" />
      {label && <span>{label}</span>}
    </label>
  )
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span className="avatar" aria-hidden="true">
      {initials}
    </span>
  )
}

export function Stars({ rating }: { rating: number }) {
  if (rating === 0) return <span className="muted">No ratings yet</span>
  const filled = Math.round(rating)
  return (
    <span className="row" style={{ gap: 6 }}>
      <span className="stars" aria-label={`${rating} out of 5`}>
        {Array.from({ length: 5 }, (_, index) => (
          <Star
            key={index}
            size={13}
            aria-hidden="true"
            fill={index < filled ? 'currentColor' : 'none'}
            style={{ display: 'inline', verticalAlign: '-2px' }}
          />
        ))}
      </span>
      <span className="num">{rating.toFixed(1)}</span>
    </span>
  )
}
