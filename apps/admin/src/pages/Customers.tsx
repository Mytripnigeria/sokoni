import { Badge, Button, StatusBadge } from '../components/ui'
import type { Column } from '../components/ui'
import { ResourcePage } from '../components/ResourcePage'
import { api } from '../lib/api'
import { formatDate, formatKobo, formatNumber } from '../lib/format'
import { useAction } from '../lib/actions'
import type { Customer } from '../types'
import { usePagedList } from '../lib/usePagedList'
import { downloadCsv, withQuery } from '../lib/api'

/** Buyers and sellers who have an account. Suspend or ban accounts that break the rules. */

export function CustomersPage() {
  const list = usePagedList<Customer>('/admin/customers', [
    { id: 'all', label: 'All', params: {} },
    { id: 'active', label: 'Active', params: { status: 'ACTIVE' } },
    { id: 'restricted', label: 'Suspended or banned', params: { status: 'SUSPENDED,BANNED' } },
  ])
  const act = useAction(list.reload)

  const setStatus = (customer: Customer, status: string, success: string) => {
    if (status === 'BANNED' && !window.confirm(`Ban ${customer.name}? They will be signed out and cannot use Sokoni.`)) return
    act(() => api.patch(`/admin/accounts/${customer.id}/status`, { status }), success)
  }

  const columns: Column<Customer>[] = [
    {
      key: 'name',
      header: 'Customer',
      render: (customer) => (
        <>
          <span className="cell-title">{customer.name}</span>
          <span className="cell-sub">{customer.email}</span>
        </>
      ),
    },
    { key: 'phone', header: 'Phone', render: (customer) => <span className="mono">{customer.phone || '—'}</span> },
    { key: 'city', header: 'City', render: (customer) => customer.city || '—' },
    { key: 'orders', header: 'Orders', align: 'right', render: (customer) => formatNumber(customer.orderCount) },
    { key: 'spend', header: 'Spent', align: 'right', render: (customer) => formatKobo(customer.spendKobo) },
    {
      key: 'status',
      header: 'Account',
      render: (customer) => (customer.status === 'ACTIVE' ? <Badge tone="success">Active</Badge> : <StatusBadge status={customer.status} />),
    },
    { key: 'joined', header: 'Joined', render: (customer) => <span className="muted">{formatDate(customer.joinedAt)}</span> },
  ]

  return (
    <ResourcePage
      title="Customers"
      description="Buyers and sellers who have an account. Suspend or ban accounts that break the rules."
      rows={list.items}
      loading={list.loading}
      error={list.error}
      columns={columns}
      getRowKey={(customer) => customer.id}
      searchText={(customer) => customer.name}
      tabs={list.tabList}
      server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
      pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
      onExport={() => downloadCsv(withQuery('/admin/exports/customers', list.filters), 'customers.csv')}
      rowActions={(customer) =>
        customer.status === 'ACTIVE' ? (
          <span className="row" style={{ flexWrap: 'nowrap' }}>
            <Button size="sm" onClick={() => setStatus(customer, 'SUSPENDED', 'Account suspended')}>
              Suspend
            </Button>
            <Button size="sm" variant="danger" onClick={() => setStatus(customer, 'BANNED', 'Account banned')}>
              Ban
            </Button>
          </span>
        ) : (
          <Button size="sm" onClick={() => setStatus(customer, 'ACTIVE', 'Account reactivated')}>
            Reactivate
          </Button>
        )
      }
    />
  )
}
