import { useState } from 'react'
import { Link } from 'react-router'
import { Badge, Notice, PageHeader, StatCard, Toggle } from '../components/ui'
import { ResourcePage, type CreateField } from '../components/ResourcePage'
import { api } from '../lib/api'
import { formatDateTime, formatKobo } from '../lib/format'
import { useAction } from '../lib/actions'
import { useApi } from '../lib/useApi'
import type { DeliveryRegion, Order, Page } from '../types'

const BOARD_COLUMNS = [
  { status: 'AWAITING_SHIPMENT', label: 'To ship' },
  { status: 'LABEL_CREATED', label: 'Label printed' },
  { status: 'IN_TRANSIT', label: 'In transit' },
  { status: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  { status: 'DELIVERY_FAILED', label: 'Failed' },
  { status: 'RETURN_IN_PROGRESS', label: 'Returning' },
]

/** The parcels that still need a courier, grouped by where they are. */
export function FulfilmentPage() {
  const { data: page, error, loading } = useApi<Page<Order>>('/admin/deliveries?pageSize=100')
  const shipping = page?.items ?? []
  const [now] = useState(() => new Date())
  const late = shipping.filter((order) => order.shipByAt && new Date(order.shipByAt) < now)

  return (
    <>
      <PageHeader title="Deliveries" description="Every parcel that still needs a courier. Move it along as it goes." />
      {error && <p className="notice notice-danger">{error}</p>}

      <div className="stats">
        <StatCard label="Parcels in flight" value={String(shipping.length)} hint="Across all couriers" />
        <StatCard label="Past ship-by date" value={String(late.length)} hint="Seller needs a nudge" trend={late.length ? 'down' : undefined} />
        <StatCard
          label="Failed or returning"
          value={String(shipping.filter((order) => order.status === 'DELIVERY_FAILED' || order.status === 'RETURN_IN_PROGRESS').length)}
          hint="Check the reason"
          trend="down"
        />
      </div>

      {page && page.total > shipping.length && <Notice tone="info">Showing the first {shipping.length} of {page.total} parcels.</Notice>}
      {loading && !page ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="board" aria-label="Deliveries by stage">
          {BOARD_COLUMNS.map((column) => {
            const cards = shipping.filter((order) => order.status === column.status)
            return (
              <section className="board-col" key={column.status} aria-labelledby={`col-${column.status}`}>
                <div className="board-col-head">
                  <h3 id={`col-${column.status}`}>{column.label}</h3>
                  <span className="badge">{cards.length}</span>
                </div>
                {cards.map((order) => (
                  <article className="board-card" key={order.id}>
                    <Link className="cell-title" to={`/orders/${order.id}`}>
                      #{order.id.slice(-6)} · {order.listingTitle}
                    </Link>
                    <span className="cell-sub">
                      {order.city} · {order.courier}
                    </span>
                    <span className="mono muted">{order.trackingCode ?? 'No tracking code'}</span>
                    {order.shipByAt && <span className="cell-sub">Ship by {formatDateTime(order.shipByAt)}</span>}
                  </article>
                ))}
                {cards.length === 0 && <p className="muted" style={{ padding: 8 }}>Nothing here.</p>}
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}

const regionFields: CreateField[] = [
  { name: 'name', label: 'Region name', required: true },
  { name: 'states', label: 'States', hint: 'Separate names with commas', kind: 'textarea' },
  { name: 'couriers', label: 'Couriers', hint: 'Separate names with commas' },
  { name: 'fee', label: 'Base fee (₦)', kind: 'number', required: true },
  { name: 'eta', label: 'Delivery time', hint: 'For example, 2 to 4 days', required: true },
]

const list = (text: string) => text.split(',').map((item) => item.trim()).filter(Boolean)

/** Groups of states that share courier options and a base fee. Checkout uses them to quote shipping. */
export function DeliveryRegionsPage() {
  const { data, error, loading, reload } = useApi<DeliveryRegion[]>('/admin/delivery-regions')
  const act = useAction(reload)
  const body = (values: Record<string, string>) => ({
    name: values.name,
    states: list(values.states ?? ''),
    couriers: list(values.couriers ?? ''),
    baseFeeKobo: Math.round(Number(values.fee) * 100),
    etaText: values.eta,
  })
  return (
    <ResourcePage
      title="Delivery regions"
      description="Groups of states that share courier options and a base fee. Switch a region off to stop quoting it."
      rows={data}
      loading={loading}
      error={error}
      columns={[
        { key: 'name', header: 'Region', render: (region) => <span className="cell-title">{region.name}</span> },
        { key: 'states', header: 'States', render: (region) => region.states.join(', ') },
        {
          key: 'couriers',
          header: 'Couriers',
          render: (region) => (
            <span className="row" style={{ gap: 6 }}>
              {region.couriers.map((courier) => (
                <Badge key={courier}>{courier}</Badge>
              ))}
            </span>
          ),
        },
        { key: 'fee', header: 'Base fee', align: 'right', render: (region) => formatKobo(region.baseFeeKobo) },
        { key: 'eta', header: 'Delivery time', render: (region) => region.etaText },
        {
          key: 'active',
          header: 'Active',
          render: (region) => (
            <Toggle
              defaultChecked={region.active}
              label={region.active ? 'On' : 'Off'}
              onChange={(on) => act(() => api.patch(`/admin/delivery-regions/${region.id}`, { active: on }), on ? 'Region on' : 'Region off')}
            />
          ),
        },
      ]}
      getRowKey={(region) => region.id}
      searchText={(region) => `${region.name} ${region.states.join(' ')}`}
      createLabel="Add region"
      createFields={regionFields}
      onCreate={(values) => act(() => api.post('/admin/delivery-regions', body(values)), 'Region added')}
      editFields={regionFields}
      initialValues={(region) => ({
        name: region.name,
        states: region.states.join(', '),
        couriers: region.couriers.join(', '),
        fee: String(region.baseFeeKobo / 100),
        eta: region.etaText,
      })}
      onEdit={(region, values) => act(() => api.patch(`/admin/delivery-regions/${region.id}`, body(values)), 'Region saved')}
      onDelete={(region) => act(() => api.del(`/admin/delivery-regions/${region.id}`), 'Region deleted')}
      deleteQuestion={(region) => `Delete ${region.name}? Regions with areas cannot be deleted.`}
    />
  )
}
