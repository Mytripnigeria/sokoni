import { useState } from 'react'
import { Link } from 'react-router'
import { Button, StatCard, StatusBadge } from '../components/ui'
import type { Column } from '../components/ui'
import { ResourcePage } from '../components/ResourcePage'
import { ReasonDialog } from '../components/dialogs'
import { api } from '../lib/api'
import { useAction } from '../lib/actions'
import { useApi } from '../lib/useApi'
import { formatDate, formatDateTime, formatKobo } from '../lib/format'
import type { Payout, Transaction } from '../types'
import { usePagedList } from '../lib/usePagedList'
import { downloadCsv, withQuery } from '../lib/api'
import type { Dashboard } from '../types'

const transactionColumns: Column<Transaction>[] = [
  { key: 'ref', header: 'Reference', render: (tx) => <span className="mono">{tx.txRef}</span> },
  {
    key: 'order',
    header: 'Order',
    render: (tx) => (
      <Link className="text-link" to={`/orders/${tx.orderId}`}>
        #{tx.orderId.slice(-6)}
      </Link>
    ),
  },
  { key: 'buyer', header: 'Buyer', render: (tx) => tx.buyerName },
  { key: 'amount', header: 'Amount', align: 'right', render: (tx) => formatKobo(tx.amountKobo) },
  { key: 'status', header: 'Status', render: (tx) => <StatusBadge status={tx.status} /> },
  { key: 'date', header: 'Date', render: (tx) => <span className="muted">{formatDateTime(tx.createdAt)}</span> },
]

/** Card and transfer payments from buyers, from Flutterwave. Read-only: money moves through orders. */

export function TransactionsPage() {
  const list = usePagedList<Transaction>('/admin/transactions', [
    { id: 'all', label: 'All', params: {} },
    { id: 'ok', label: 'Successful', params: { status: 'SUCCESSFUL' } },
    { id: 'pending', label: 'Pending', params: { status: 'PENDING' } },
    { id: 'failed', label: 'Failed', params: { status: 'FAILED' } },
    { id: 'refunded', label: 'Refunded', params: { status: 'REFUNDED' } },
  ])
  return (
    <ResourcePage
      title="Transactions"
      description="Card and transfer payments from buyers, from Flutterwave."
      rows={list.items}
      loading={list.loading}
      error={list.error}
      columns={transactionColumns}
      getRowKey={(tx) => tx.id}
      searchText={(tx) => tx.txRef}
      tabs={list.tabList}
      server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
      pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
      onExport={() => downloadCsv(withQuery('/admin/exports/transactions', list.filters), 'transactions.csv')}
    />
  )
}

/** Withdrawals sellers asked for. Check each one before you approve it. */
export function PayoutsPage() {
  const list = usePagedList<Payout>('/admin/payouts', [
    { id: 'requested', label: 'To approve', params: { status: 'REQUESTED' } },
    { id: 'settled', label: 'Settled', params: { status: 'SETTLED' } },
    { id: 'failed', label: 'Failed', params: { status: 'FAILED' } },
  ])
  const dashboard = useApi<Dashboard>('/admin/dashboard')
  const act = useAction(list.reload)
  const [rejecting, setRejecting] = useState<Payout | null>(null)

  const columns: Column<Payout>[] = [
    { key: 'ref', header: 'Reference', render: (payout) => <span className="mono">{payout.reference}</span> },
    { key: 'seller', header: 'Seller', render: (payout) => <span className="cell-title">{payout.sellerName}</span> },
    {
      key: 'bank',
      header: 'Bank',
      render: (payout) => (
        <>
          {payout.bankName}
          <span className="cell-sub">Ending {payout.accountLast4}</span>
        </>
      ),
    },
    { key: 'amount', header: 'Amount', align: 'right', render: (payout) => formatKobo(payout.amountKobo) },
    {
      key: 'status',
      header: 'Status',
      render: (payout) => (
        <>
          <StatusBadge status={payout.status} />
          {payout.failureReason && <span className="cell-sub">{payout.failureReason}</span>}
        </>
      ),
    },
    { key: 'requested', header: 'Requested', render: (payout) => <span className="muted">{formatDate(payout.requestedAt)}</span> },
  ]

  return (
    <>
      <ResourcePage
        title="Payouts"
        description="Money sellers asked to move to their bank. Approving sends the transfer. Rejecting returns the money to the seller."
        rows={list.items}
        loading={list.loading}
        error={list.error}
        summary={
          dashboard.data ? (
            <div className="stats">
              <StatCard
                label="Waiting for approval"
                value={formatKobo(dashboard.data.stats.payoutsWaitingKobo)}
                hint={`${dashboard.data.stats.payoutsWaitingCount} requests`}
              />
            </div>
          ) : undefined
        }
        columns={columns}
        getRowKey={(payout) => payout.id}
        searchText={(payout) => payout.reference}
        tabs={list.tabList}
        server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
        pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
        onExport={() => downloadCsv(withQuery('/admin/exports/payouts', list.filters), 'payouts.csv')}
        rowActions={(payout) =>
          payout.status === 'REQUESTED' ? (
            <span className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
              <Button size="sm" variant="danger" onClick={() => setRejecting(payout)}>
                Reject
              </Button>
              <Button size="sm" variant="primary" onClick={() => act(() => api.post(`/admin/payouts/${payout.id}/approve`), 'Transfer sent to the bank')}>
                Approve
              </Button>
            </span>
          ) : null
        }
      />
      <ReasonDialog
        open={rejecting !== null}
        title="Reject payout"
        label="Reason for the seller"
        confirmLabel="Reject payout"
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => act(() => api.post(`/admin/payouts/${rejecting!.id}/reject`, { reason }), 'Payout rejected')}
      />
    </>
  )
}

