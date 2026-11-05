import { Link } from 'react-router'
import { AlertTriangle, BadgeCheck, Download, Flag, Megaphone, ShoppingBag, Store, Wallet } from 'lucide-react'
import { BarChart, HorizontalBars } from '../components/Charts'
import { Avatar, Button, Card, DataTable, Notice, PageHeader, StatCard, StatusBadge } from '../components/ui'
import type { Column } from '../components/ui'
import { formatDateTime, formatKobo, formatKoboCompact, formatNumber } from '../lib/format'
import { useApi } from '../lib/useApi'
import { downloadCsv } from '../lib/api'
import type { Dashboard, Order } from '../types'

const recentColumns: Column<Order>[] = [
  {
    key: 'order',
    header: 'Order',
    render: (order) => (
      <Link className="cell-title" to={`/orders/${order.id}`}>
        #{order.id.slice(-6)}
      </Link>
    ),
  },
  {
    key: 'listing',
    header: 'Item',
    render: (order) => (
      <>
        <span className="cell-title">{order.listingTitle}</span>
        <span className="cell-sub">{order.buyerName}</span>
      </>
    ),
  },
  { key: 'total', header: 'Total', align: 'right', render: (order) => formatKobo(order.buyerTotalKobo) },
  { key: 'status', header: 'Status', render: (order) => <StatusBadge status={order.status} /> },
  { key: 'created', header: 'Placed', render: (order) => <span className="muted">{formatDateTime(order.createdAt)}</span> },
]

export default function DashboardPage() {
  const { data, error, loading } = useApi<Dashboard>('/admin/dashboard')

  if (!data) {
    return (
      <>
        <PageHeader title="Dashboard" description="How the marketplace is doing today." />
        {error ? <Notice>{error}</Notice> : <p className="muted">{loading ? 'Loading…' : ''}</p>}
      </>
    )
  }

  const { stats } = data
  const queue = [
    { label: 'Seller verifications waiting', count: stats.pendingVerifications, to: '/sellers/verification', icon: BadgeCheck },
    { label: 'Open reports', count: stats.openReports, to: '/sellers/reports', icon: Flag },
    { label: 'Open disputes', count: stats.openDisputes, to: '/orders/disputes', icon: AlertTriangle },
    { label: 'Payouts waiting for approval', count: stats.payoutsWaitingCount, to: '/payments/payouts', icon: Wallet },
  ]

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="How the marketplace is doing today."
        actions={
          <>
            <Button icon={<Download size={16} />} onClick={() => downloadCsv('/admin/exports/sales', 'sales-last-14-days.csv')}>
              Export sales
            </Button>
            <Link to="/notifications" className="btn btn-primary">
              <Megaphone size={16} aria-hidden="true" />
              Send notification
            </Link>
          </>
        }
      />

      <div className="stats">
        <StatCard
          label="Sales today"
          value={formatKobo(stats.salesTodayKobo)}
          hint={`${stats.salesTodayDelta >= 0 ? '+' : ''}${stats.salesTodayDelta}% vs yesterday`}
          trend={stats.salesTodayDelta >= 0 ? 'up' : 'down'}
          icon={<Wallet size={16} />}
        />
        <StatCard
          label="Orders today"
          value={formatNumber(stats.ordersToday)}
          hint={`${stats.ordersTodayDelta >= 0 ? '+' : ''}${stats.ordersTodayDelta}% vs yesterday`}
          trend={stats.ordersTodayDelta >= 0 ? 'up' : 'down'}
          icon={<ShoppingBag size={16} />}
        />
        <StatCard label="Active listings" value={formatNumber(stats.activeListings)} hint="Live on the app now" icon={<Store size={16} />} />
        <StatCard
          label="Payouts waiting"
          value={formatKobo(stats.payoutsWaitingKobo)}
          hint={`${stats.payoutsWaitingCount} to approve`}
          icon={<Wallet size={16} />}
        />
      </div>

      <div className="split">
        <Card title="Sales, last 14 days" description="Buyer totals from paid orders, in naira.">
          <BarChart data={data.revenueLast14Days} format={formatKoboCompact} label="Sales for the last 14 days" />
        </Card>

        <Card title="Needs your attention">
          <ul className="list" style={{ margin: '-20px -20px' }}>
            {queue.map((item) => (
              <li key={item.label}>
                <span className="icon-btn" style={{ border: 0, background: 'var(--lime-soft)', color: 'var(--moss)' }} aria-hidden="true">
                  <item.icon size={16} />
                </span>
                <span className="list-grow">{item.label}</span>
                <span className="badge badge-warning num">{item.count}</span>
                <Link className="text-link" to={item.to}>
                  Review
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="split">
        <Card title="Recent orders" flush action={<Link className="text-link" to="/orders">View all orders</Link>}>
          <DataTable columns={recentColumns} rows={data.recentOrders} getRowKey={(order) => order.id} />
        </Card>

        <Card title="Order pipeline" description="Where orders sit right now.">
          <HorizontalBars data={data.orderPipeline} format={formatNumber} />
        </Card>
      </div>

      <Card title="Newest sellers" description="Sellers who joined most recently" action={<Link className="text-link" to="/sellers">All sellers</Link>}>
        <ul className="list" style={{ margin: '-20px -20px' }}>
          {data.newestSellers.map((seller) => (
            <li key={seller.id}>
              <Avatar name={seller.ownerName} />
              <span className="list-grow">
                <span className="cell-title">{seller.shopName}</span>
                <span className="cell-sub">
                  {seller.ownerName}
                  {seller.state ? ` · ${seller.state}` : ''}
                </span>
              </span>
              <StatusBadge status={seller.status === 'APPROVED' ? 'VERIFIED' : 'PENDING'} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
