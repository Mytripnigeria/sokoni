import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Badge, Button, Avatar, Field, Modal, StatusBadge, Stars, Toggle } from '../components/ui'
import type { Column } from '../components/ui'
import { ResourcePage } from '../components/ResourcePage'
import { ReasonDialog } from '../components/dialogs'
import { api } from '../lib/api'
import { useAction } from '../lib/actions'
import { formatDate, formatNumber } from '../lib/format'
import type { Report, Review, Seller, Verification } from '../types'
import { usePagedList } from '../lib/usePagedList'
import { downloadCsv, withQuery } from '../lib/api'

export function SellersPage() {
  const list = usePagedList<Seller>('/admin/sellers', [
    { id: 'all', label: 'All', params: {} },
    { id: 'verified', label: 'Verified', params: { verified: 'true' } },
    { id: 'unverified', label: 'Not verified', params: { verified: 'false' } },
    { id: 'suspended', label: 'Suspended', params: { status: 'SUSPENDED,BANNED' } },
  ])
  const act = useAction(list.reload)
  const columns: Column<Seller>[] = [
    {
      key: 'shop',
      header: 'Shop',
      render: (seller) => (
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <Avatar name={seller.ownerName} />
          <div style={{ minWidth: 0 }}>
            <span className="cell-title">{seller.shopName}</span>
            <span className="cell-sub">
              {seller.ownerName}
              {seller.state ? ` · ${seller.state}` : ''}
            </span>
          </div>
        </div>
      ),
    },
    { key: 'listings', header: 'Listings', align: 'right', render: (seller) => formatNumber(seller.listingCount) },
    { key: 'sales', header: 'Sales', align: 'right', render: (seller) => formatNumber(seller.salesCount) },
    { key: 'rating', header: 'Rating', render: (seller) => <Stars rating={seller.rating} /> },
    {
      key: 'verified',
      header: 'Verified',
      render: (seller) => (
        <Toggle
          defaultChecked={seller.verified}
          label={seller.verified ? 'Verified' : 'Not verified'}
          onChange={(on) => act(() => api.patch(`/admin/sellers/${seller.id}/verified`, { verified: on }), on ? 'Seller verified' : 'Verification removed')}
        />
      ),
    },
    { key: 'status', header: 'Account', render: (seller) => <StatusBadge status={seller.status} /> },
    { key: 'joined', header: 'Joined', render: (seller) => <span className="muted">{formatDate(seller.joinedAt)}</span> },
  ]
  return (
    <ResourcePage
      title="Sellers"
      description="Everyone who sells on Sokoni, with their verification and account status."
      rows={list.items}
      loading={list.loading}
      error={list.error}
      columns={columns}
      getRowKey={(seller) => seller.id}
      searchText={(seller) => seller.shopName}
      tabs={list.tabList}
      server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
      pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
      onExport={() => downloadCsv(withQuery('/admin/exports/sellers', list.filters), 'sellers.csv')}
      rowActions={(seller) =>
        seller.status === 'ACTIVE' ? (
          <Button size="sm" variant="danger" onClick={() => act(() => api.patch(`/admin/accounts/${seller.id}/status`, { status: 'SUSPENDED' }), 'Seller suspended')}>
            Suspend
          </Button>
        ) : (
          <Button size="sm" onClick={() => act(() => api.patch(`/admin/accounts/${seller.id}/status`, { status: 'ACTIVE' }), 'Seller reactivated')}>
            Reactivate
          </Button>
        )
      }
    />
  )
}

export function VerificationPage() {
  const list = usePagedList<Verification>('/admin/verifications', [
    { id: 'pending', label: 'Waiting', params: { status: 'PENDING' } },
    { id: 'approved', label: 'Approved', params: { status: 'APPROVED' } },
    { id: 'rejected', label: 'Rejected', params: { status: 'REJECTED' } },
  ])
  const act = useAction(list.reload)
  const [rejecting, setRejecting] = useState<Verification | null>(null)
  const columns: Column<Verification>[] = [
    {
      key: 'seller',
      header: 'Seller',
      render: (item) => (
        <>
          <span className="cell-title">{item.shopName}</span>
          <span className="cell-sub">{item.sellerName}</span>
        </>
      ),
    },
    { key: 'id', header: 'ID type', render: (item) => <Badge>{item.idType}</Badge> },
    {
      key: 'bank',
      header: 'Bank account name',
      render: (item) => (
        <>
          {item.bankAccountName}
          <span className="cell-sub">Must match the name on the ID</span>
        </>
      ),
    },
    { key: 'submitted', header: 'Submitted', render: (item) => <span className="muted">{formatDate(item.submittedAt)}</span> },
    { key: 'status', header: 'Status', render: (item) => <StatusBadge status={item.status} /> },
  ]
  return (
    <>
      <ResourcePage
        title="Seller verification"
        description="Check each ID and bank account name before approving. Verified sellers can receive payouts."
        rows={list.items}
        loading={list.loading}
        error={list.error}
        columns={columns}
        getRowKey={(item) => item.id}
        searchText={(item) => item.shopName}
        tabs={list.tabList}
        server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
        pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
        rowActions={(item) =>
          item.status === 'PENDING' ? (
            <span className="row" style={{ flexWrap: 'nowrap' }}>
              <Button size="sm" variant="danger" onClick={() => setRejecting(item)}>
                Reject
              </Button>
              <Button size="sm" variant="primary" onClick={() => act(() => api.post(`/admin/verifications/${item.id}/approve`), 'Seller verified')}>
                Approve
              </Button>
            </span>
          ) : null
        }
      />
      <ReasonDialog
        open={rejecting !== null}
        title="Reject verification"
        label="Reason the seller will see"
        confirmLabel="Reject"
        onClose={() => setRejecting(null)}
        onConfirm={(reason) => act(() => api.post(`/admin/verifications/${rejecting!.id}/reject`, { reason }), 'Verification rejected')}
      />
    </>
  )
}

export function SellerReviewsPage() {
  const list = usePagedList<Review>('/admin/reviews', [
    { id: 'public', label: 'Public', params: { hidden: 'false' } },
    { id: 'hidden', label: 'Hidden', params: { hidden: 'true' } },
    { id: 'low', label: 'Low ratings (1 to 2)', params: { maxRating: '2' } },
  ])
  const act = useAction(list.reload)
  const columns: Column<Review>[] = [
    {
      key: 'review',
      header: 'Review',
      render: (review) => (
        <>
          <Stars rating={review.rating} />
          <span style={{ display: 'block', color: 'var(--ink)', maxWidth: 420 }}>{review.comment || 'No comment'}</span>
          <span className="cell-sub">
            {review.reviewerName} on {review.sellerName} · {formatDate(review.createdAt)}
          </span>
        </>
      ),
    },
    {
      key: 'order',
      header: 'Order',
      render: (review) => (
        <Link className="text-link" to={`/orders/${review.orderId}`}>
          #{review.orderId.slice(-6)}
        </Link>
      ),
    },
    {
      key: 'visibility',
      header: 'Visibility',
      render: (review) => (review.hidden ? <Badge tone="warning">Hidden</Badge> : <Badge tone="success">Public</Badge>),
    },
  ]
  return (
    <ResourcePage
      title="Reviews"
      description="Buyer reviews of sellers. Hide any that break the rules, such as contact details or abuse."
      rows={list.items}
      loading={list.loading}
      error={list.error}
      columns={columns}
      getRowKey={(review) => review.id}
      searchText={(review) => review.comment}
      tabs={list.tabList}
      server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
      pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
      rowActions={(review) => (
        <Button size="sm" onClick={() => act(() => api.patch(`/admin/reviews/${review.id}`, { hidden: !review.hidden }), review.hidden ? 'Review shown' : 'Review hidden')}>
          {review.hidden ? 'Show' : 'Hide'}
        </Button>
      )}
    />
  )
}

/** Takes an action on a report. The choices depend on whether it is about an advertisement or an account. */
function ReportActionDialog({ report, onClose, onDone }: { report: Report | null; onClose: () => void; onDone: () => void }) {
  const act = useAction(onDone)
  const [action, setAction] = useState('')
  const [note, setNote] = useState('')
  const choices = report?.targetType === 'LISTING' ? [{ value: 'REMOVE_LISTING', label: 'Remove the advertisement' }, { value: 'HIDE_LISTING', label: 'Hide the advertisement' }] : [{ value: 'SUSPEND_USER', label: 'Suspend the seller account' }]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!report) return
    const ok = await act(() => api.post(`/admin/reports/${report.id}/action`, { action: action || choices[0].value, note }), 'Report actioned')
    if (ok) {
      setAction('')
      setNote('')
      onClose()
    }
  }

  return (
    <Modal
      open={report !== null}
      title="Take action on report"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="danger" type="submit" form="report-action-form">
            Take action
          </Button>
        </>
      }
    >
      {report && (
        <form id="report-action-form" className="stack" onSubmit={submit}>
          <p className="muted">{report.reason}</p>
          <Field label="Action">
            <select value={action || choices[0].value} onChange={(event) => setAction(event.target.value)}>
              {choices.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Note for the record">
            <textarea value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        </form>
      )}
    </Modal>
  )
}

export function SellerReportsPage() {
  const list = usePagedList<Report>('/admin/reports', [
    { id: 'open', label: 'Open', params: { status: 'OPEN' } },
    { id: 'listings', label: 'Advertisements', params: { type: 'LISTING' } },
    { id: 'users', label: 'Seller accounts', params: { type: 'USER' } },
    { id: 'closed', label: 'Closed', params: { status: 'ACTIONED,DISMISSED' } },
  ])
  const act = useAction(list.reload)
  const [acting, setActing] = useState<Report | null>(null)
  const [dismissing, setDismissing] = useState<Report | null>(null)
  const columns: Column<Report>[] = [
    {
      key: 'target',
      header: 'Reported',
      render: (report) => (
        <>
          <span className="cell-title">{report.targetName}</span>
          <span className="cell-sub">{report.targetType === 'LISTING' ? 'Advertisement' : 'Seller account'}</span>
        </>
      ),
    },
    { key: 'reason', header: 'Reason', render: (report) => report.reason },
    { key: 'reporter', header: 'Reported by', render: (report) => report.reporterName },
    { key: 'status', header: 'Status', render: (report) => <StatusBadge status={report.status} /> },
    { key: 'date', header: 'Date', render: (report) => <span className="muted">{formatDate(report.createdAt)}</span> },
  ]
  return (
    <>
      <ResourcePage
        title="Reports"
        description="Things users have flagged: fake items, abuse, or off-app payments. Action or dismiss each one."
        rows={list.items}
        loading={list.loading}
        error={list.error}
        columns={columns}
        getRowKey={(report) => report.id}
        searchText={(report) => report.reason}
        tabs={list.tabList}
        server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
        pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
        rowActions={(report) =>
          report.status === 'OPEN' ? (
            <span className="row" style={{ flexWrap: 'nowrap' }}>
              <Button size="sm" onClick={() => setDismissing(report)}>
                Dismiss
              </Button>
              <Button size="sm" variant="danger" onClick={() => setActing(report)}>
                Take action
              </Button>
            </span>
          ) : null
        }
      />
      <ReportActionDialog report={acting} onClose={() => setActing(null)} onDone={list.reload} />
      <ReasonDialog
        open={dismissing !== null}
        title="Dismiss report"
        label="Note for the record (optional)"
        confirmLabel="Dismiss"
        required={false}
        onClose={() => setDismissing(null)}
        onConfirm={(note) => act(() => api.post(`/admin/reports/${dismissing!.id}/dismiss`, { note }), 'Report dismissed')}
      />
    </>
  )
}

