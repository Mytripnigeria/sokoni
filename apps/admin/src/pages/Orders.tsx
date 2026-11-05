import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { Ban, Undo2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Modal, Notice, PageHeader, StatusBadge } from '../components/ui'
import type { Column } from '../components/ui'
import { ResourcePage } from '../components/ResourcePage'
import { api } from '../lib/api'
import { formatDate, formatDateTime, formatKobo, humanize } from '../lib/format'
import { useAction } from '../lib/actions'
import { useApi } from '../lib/useApi'
import type { Dispute, FeeChange, FeeSettings, Order, OrderDetail } from '../types'
import { usePagedList } from '../lib/usePagedList'
import { downloadCsv, withQuery } from '../lib/api'

const orderColumns: Column<Order>[] = [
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
    key: 'item',
    header: 'Item',
    render: (order) => (
      <>
        <span className="cell-title">{order.listingTitle}</span>
        <span className="cell-sub">
          {order.sellerName} → {order.buyerName}
        </span>
      </>
    ),
  },
  { key: 'total', header: 'Buyer total', align: 'right', render: (order) => formatKobo(order.buyerTotalKobo) },
  { key: 'earn', header: 'Seller gets', align: 'right', render: (order) => formatKobo(order.sellerEarningsKobo) },
  { key: 'status', header: 'Status', render: (order) => <StatusBadge status={order.status} /> },
  { key: 'placed', header: 'Placed', render: (order) => <span className="muted">{formatDate(order.createdAt)}</span> },
]

export function OrdersPage() {
  const list = usePagedList<Order>('/admin/orders', [
    { id: 'all', label: 'All', params: {} },
    { id: 'active', label: 'In progress', params: { status: 'PENDING_PAYMENT,PAID,AWAITING_SHIPMENT,LABEL_CREATED,IN_TRANSIT,OUT_FOR_DELIVERY,DELIVERED' } },
    { id: 'issues', label: 'Issues', params: { status: 'DISPUTED,DELIVERY_FAILED,RETURN_IN_PROGRESS' } },
    { id: 'closed', label: 'Closed', params: { status: 'COMPLETED,CANCELLED,REFUNDED' } },
  ])
  return (
    <ResourcePage
      title="Orders"
      description="Every order, from payment to completion. Money is held until the buyer confirms delivery."
      rows={list.items}
      loading={list.loading}
      error={list.error}
      columns={orderColumns}
      getRowKey={(order) => order.id}
      searchText={(order) => order.id}
      tabs={list.tabList}
      server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
      pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
      onExport={() => downloadCsv(withQuery('/admin/exports/orders', list.filters), 'orders.csv')}
    />
  )
}

/** Settles an open dispute. Each choice posts its own ledger entries, so the balances always add up. */
export function ResolveDisputeDialog({ dispute, onClose, onDone }: { dispute: Dispute | null; onClose: () => void; onDone: () => void }) {
  const act = useAction(onDone)
  const [resolution, setResolution] = useState('BUYER')
  const [refundNaira, setRefundNaira] = useState('')
  const [note, setNote] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dispute) return
    const body: Record<string, unknown> = { resolution, note }
    if (resolution === 'PARTIAL') body.refundKobo = Math.round(Number(refundNaira) * 100)
    const ok = await act(() => api.post(`/admin/disputes/${dispute.id}/resolve`, body), 'Dispute resolved')
    if (ok) {
      setNote('')
      setRefundNaira('')
      onClose()
    }
  }

  return (
    <Modal
      open={dispute !== null}
      title="Resolve dispute"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="resolve-form">
            Resolve
          </Button>
        </>
      }
    >
      {dispute && (
        <form id="resolve-form" className="stack" onSubmit={submit}>
          <p className="muted">{dispute.reason}</p>
          <Field label="Outcome">
            <select value={resolution} onChange={(event) => setResolution(event.target.value)}>
              <option value="BUYER">Refund the buyer in full</option>
              <option value="SELLER">Release payment to the seller</option>
              <option value="PARTIAL">Part refund to the buyer, rest to the seller</option>
            </select>
          </Field>
          {resolution === 'PARTIAL' && (
            <Field label="Amount to refund the buyer (₦)" hint="Taken from the seller's available earnings">
              <input type="number" min={1} required value={refundNaira} onChange={(event) => setRefundNaira(event.target.value)} />
            </Field>
          )}
          <Field label="Reason for the record">
            <textarea required value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        </form>
      )}
    </Modal>
  )
}

export function OrderDetailPage() {
  const { orderId } = useParams()
  const { data: order, error, reload } = useApi<OrderDetail>(orderId ? `/admin/orders/${orderId}` : null)
  const act = useAction(reload)
  const [resolving, setResolving] = useState<Dispute | null>(null)

  if (!order) {
    return (
      <Card>
        <EmptyState title={error ? 'Could not load this order' : 'Loading…'} text={error ?? undefined} />
      </Card>
    )
  }

  const openDispute = order.disputes.find((dispute) => dispute.status === 'OPEN')
  const currentIndex = ['PENDING_PAYMENT', 'PAID', 'AWAITING_SHIPMENT', 'LABEL_CREATED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED'].indexOf(order.status)
  const steps = ['PENDING_PAYMENT', 'PAID', 'AWAITING_SHIPMENT', 'LABEL_CREATED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED']

  return (
    <>
      <PageHeader
        title={`Order #${order.id.slice(-6)}`}
        description={`${order.listingTitle} · placed ${formatDateTime(order.createdAt)}`}
        actions={
          <>
            <StatusBadge status={order.status} />
            {order.canRefund && (
              <Button
                variant="danger"
                icon={<Undo2 size={16} />}
                onClick={() => {
                  if (window.confirm('Refund the buyer the full amount? This cannot be undone.')) act(() => api.post(`/admin/orders/${order.id}/refund`, {}), 'Buyer refunded')
                }}
              >
                Refund buyer
              </Button>
            )}
            {order.canCancel && (
              <Button variant="danger" icon={<Ban size={16} />} onClick={() => act(() => api.post(`/admin/orders/${order.id}/cancel`), 'Order cancelled')}>
                Cancel order
              </Button>
            )}
            {openDispute && (
              <Button variant="primary" onClick={() => setResolving(openDispute)}>
                Resolve dispute
              </Button>
            )}
          </>
        }
      />

      <div className="split">
        <div className="stack">
          <Card title="Progress" description="Where this order is in its journey.">
            {['CANCELLED', 'REFUNDED', 'DISPUTED'].includes(order.status) && currentIndex === -1 ? (
              <EmptyState title={`This order is ${humanize(order.status).toLowerCase()}`} text="The timeline stops here." />
            ) : (
              <ol className="timeline" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {steps.map((step, index) => {
                  const state = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'pending'
                  return (
                    <li key={step} className={state === 'pending' ? undefined : state}>
                      <strong style={{ color: state === 'pending' ? 'var(--muted)' : 'var(--ink)' }}>{humanize(step)}</strong>
                    </li>
                  )
                })}
              </ol>
            )}
          </Card>

          <Card title="History" description="Every status change, with who made it.">
            <ul className="list" style={{ margin: '-20px -20px' }}>
              {order.events.map((event, index) => (
                <li key={`${event.at}-${index}`}>
                  <span className="list-grow">
                    <span className="cell-title">{humanize(event.toStatus)}</span>
                    <span className="cell-sub">
                      {humanize(event.actorType)} · {formatDateTime(event.at)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          {order.disputes.length > 0 && (
            <Card title="Disputes" flush>
              <ul className="list">
                {order.disputes.map((dispute) => (
                  <li key={dispute.id}>
                    <span className="list-grow">
                      <span className="cell-title">{dispute.reason}</span>
                      <span className="cell-sub">
                        Opened by {humanize(dispute.openedBy).toLowerCase()} · {formatDate(dispute.openedAt)}
                        {dispute.resolution ? ` · ${dispute.resolution}` : ''}
                      </span>
                    </span>
                    <StatusBadge status={dispute.status} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="stack">
          <Card title="Money">
            <dl className="kv">
              <dt>Item price</dt>
              <dd>{formatKobo(order.itemPriceKobo)}</dd>
              <dt>Delivery fee</dt>
              <dd>{formatKobo(order.deliveryFeeKobo)}</dd>
              <dt>Buyer protection</dt>
              <dd>{formatKobo(order.buyerProtectionFeeKobo)}</dd>
              <dt>Buyer paid</dt>
              <dd>{formatKobo(order.buyerTotalKobo)}</dd>
              <dt>Sokoni commission</dt>
              <dd>−{formatKobo(order.sellerCommissionKobo)}</dd>
              <dt>Seller earns</dt>
              <dd>{formatKobo(order.sellerEarningsKobo)}</dd>
              <dt>Payment</dt>
              <dd>{order.payment ? <StatusBadge status={order.payment.status} /> : 'Not paid yet'}</dd>
            </dl>
          </Card>

          <Card title="Shipment">
            <dl className="kv">
              <dt>Courier</dt>
              <dd>{order.courier}</dd>
              <dt>Tracking code</dt>
              <dd className="mono">{order.trackingCode ?? 'Not created yet'}</dd>
              <dt>Deliver to</dt>
              <dd>{order.city || 'Not set'}</dd>
              <dt>Ship by</dt>
              <dd>{order.shipByAt ? formatDateTime(order.shipByAt) : 'Not set'}</dd>
            </dl>
          </Card>

          <Card title="People">
            <dl className="kv">
              <dt>Buyer</dt>
              <dd>{order.buyerName}</dd>
              <dt>Seller</dt>
              <dd>{order.sellerName}</dd>
              <dt>Advertisement</dt>
              <dd>
                <Link className="text-link" to={`/listings/${order.listingId}`}>
                  View advertisement
                </Link>
              </dd>
            </dl>
          </Card>
        </div>
      </div>

      <ResolveDisputeDialog dispute={resolving} onClose={() => setResolving(null)} onDone={reload} />
    </>
  )
}

export function DisputesPage() {
  const list = usePagedList<Dispute>('/admin/disputes', [
    { id: 'open', label: 'Open', params: { status: 'OPEN' } },
    { id: 'resolved', label: 'Resolved', params: { status: 'RESOLVED_BUYER,RESOLVED_SELLER,RESOLVED_PARTIAL' } },
  ])
  const [resolving, setResolving] = useState<Dispute | null>(null)
  const columns: Column<Dispute>[] = [
    {
      key: 'order',
      header: 'Order',
      render: (dispute) => (
        <Link className="cell-title" to={`/orders/${dispute.orderId}`}>
          #{dispute.orderId.slice(-6)}
        </Link>
      ),
    },
    { key: 'reason', header: 'Reason', render: (dispute) => dispute.reason },
    { key: 'by', header: 'Opened by', render: (dispute) => <Badge>{humanize(dispute.openedBy)}</Badge> },
    { key: 'status', header: 'Status', render: (dispute) => <StatusBadge status={dispute.status} /> },
    { key: 'opened', header: 'Opened', render: (dispute) => <span className="muted">{formatDate(dispute.openedAt)}</span> },
  ]
  return (
    <>
      <ResourcePage
        title="Disputes"
        description="Orders where a buyer has asked for help. Resolve each one before money moves."
        rows={list.items}
        loading={list.loading}
        error={list.error}
        columns={columns}
        getRowKey={(dispute) => dispute.id}
        searchText={(dispute) => dispute.orderId}
        tabs={list.tabList}
        server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
        pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
        rowActions={(dispute) =>
          dispute.status === 'OPEN' ? (
            <Button size="sm" variant="primary" onClick={() => setResolving(dispute)}>
              Resolve
            </Button>
          ) : null
        }
      />
      <ResolveDisputeDialog dispute={resolving} onClose={() => setResolving(null)} onDone={list.reload} />
    </>
  )
}

/** Fees, delivery deadlines and payout timing. Each saved change is a new rule. */
export function OrderSettingsPage() {
  const settings = useApi<FeeSettings>('/admin/settings')
  const history = useApi<FeeChange[]>('/admin/settings/history')
  const act = useAction(() => {
    settings.reload()
    history.reload()
  })

  if (!settings.data) {
    return (
      <>
        <PageHeader title="Order settings" description="Fees, delivery deadlines and payout timing." />
        {settings.error ? <Notice>{settings.error}</Notice> : <p className="muted">Loading…</p>}
      </>
    )
  }

  const s = settings.data
  return (
    <>
      <PageHeader
        title="Order settings"
        description="Fees, delivery deadlines and payout timing. Each saved change is a new rule, so past orders keep the fees they were sold at."
      />

      <form
        className="split"
        key={JSON.stringify(s)}
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const naira = (key: string) => Math.round(Number(form.get(key)) * 100)
          act(
            () =>
              api.put('/admin/settings', {
                sellerCommissionPercent: Number(form.get('sellerCommissionPercent')),
                buyerProtectionPercent: Number(form.get('buyerProtectionPercent')),
                minimumProtectionFeeKobo: naira('minimumProtectionFee'),
                shipByDays: Number(form.get('shipByDays')),
                autoConfirmDays: Number(form.get('autoConfirmDays')),
                payoutHoldDays: Number(form.get('payoutHoldDays')),
                minimumPayoutKobo: naira('minimumPayout'),
              }),
            'Settings saved. New orders use them from now on.',
          )
        }}
      >
        <div className="stack">
          <Card title="Fees" description="Used when a buyer checks out and when a sale completes.">
            <div className="form-grid">
              <Field label="Seller commission (%)" hint="Taken from the item price when a sale completes.">
                <input name="sellerCommissionPercent" type="number" min={0} max={100} step="0.01" defaultValue={s.sellerCommissionPercent} />
              </Field>
              <Field label="Buyer protection (%)" hint="Paid by the buyer on top of the item price.">
                <input name="buyerProtectionPercent" type="number" min={0} max={100} step="0.01" defaultValue={s.buyerProtectionPercent} />
              </Field>
              <div className="wide">
                <Field label="Minimum buyer protection fee (₦)">
                  <input name="minimumProtectionFee" type="number" min={0} step="1" defaultValue={s.minimumProtectionFeeKobo / 100} />
                </Field>
              </div>
            </div>
          </Card>

          <Card title="Delivery and payouts">
            <div className="form-grid">
              <Field label="Ship within (days)" hint="The seller has this long to hand the parcel over.">
                <input name="shipByDays" type="number" min={1} max={30} defaultValue={s.shipByDays} />
              </Field>
              <Field label="Auto-confirm after delivery (days)" hint="Completes the order if the buyer says nothing.">
                <input name="autoConfirmDays" type="number" min={1} max={30} defaultValue={s.autoConfirmDays} />
              </Field>
              <Field label="Payout hold (days)" hint="Earnings wait this long after completion before they can be withdrawn.">
                <input name="payoutHoldDays" type="number" min={0} max={90} defaultValue={s.payoutHoldDays} />
              </Field>
              <Field label="Minimum payout (₦)">
                <input name="minimumPayout" type="number" min={0} step="1" defaultValue={s.minimumPayoutKobo / 100} />
              </Field>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button variant="primary" type="submit">
                Save changes
              </Button>
            </div>
          </Card>
        </div>

        <Card title="Fee history" flush>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Effective</th>
                  <th scope="col" className="num">Commission</th>
                  <th scope="col" className="num">Protection</th>
                  <th scope="col">Changed by</th>
                </tr>
              </thead>
              <tbody>
                {(history.data ?? []).map((change) => (
                  <tr key={change.id}>
                    <td>{formatDateTime(change.effectiveFrom)}</td>
                    <td className="num">{change.commissionPercent}%</td>
                    <td className="num">{change.protectionPercent}%</td>
                    <td>{change.changedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </form>
    </>
  )
}

