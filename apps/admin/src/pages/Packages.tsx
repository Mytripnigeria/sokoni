import { useState } from 'react'
import { Button, Field, Modal, Notice, StatusBadge, Toggle } from '../components/ui'
import type { Column } from '../components/ui'
import { ResourcePage, type CreateField } from '../components/ResourcePage'
import { api } from '../lib/api'
import { useAction } from '../lib/actions'
import { usePagedList } from '../lib/usePagedList'
import { useApi } from '../lib/useApi'
import { formatDate, formatKobo, formatNumber } from '../lib/format'
import type { Customer, FeaturedPackage, Listing, ListingPackage, Placement, UserPackage } from '../types'
import type { Page } from '../types'

const toKobo = (naira: string) => Math.round(Number(naira) * 100)
const toNaira = (kobo: number) => String(kobo / 100)

const listingPackageFields: CreateField[] = [
  { name: 'name', label: 'Package name', required: true },
  { name: 'listingCredits', label: 'Listing credits', kind: 'number', required: true },
  { name: 'durationDays', label: 'Duration (days)', kind: 'number', required: true },
  { name: 'price', label: 'Price (₦)', kind: 'number', required: true },
]

// Bundles of listing credits sellers buy to post more ads.

export function ListingPackagesPage() {
  const { data, error, loading, reload } = useApi<ListingPackage[]>('/admin/listing-packages')
  const act = useAction(reload)
  const columns: Column<ListingPackage>[] = [
    { key: 'name', header: 'Package', render: (pkg) => <span className="cell-title">{pkg.name}</span> },
    { key: 'credits', header: 'Listing credits', align: 'right', render: (pkg) => formatNumber(pkg.listingCredits) },
    { key: 'duration', header: 'Lasts', render: (pkg) => `${pkg.durationDays} days` },
    { key: 'price', header: 'Price', align: 'right', render: (pkg) => formatKobo(pkg.priceKobo) },
    { key: 'sold', header: 'Sold', align: 'right', render: (pkg) => formatNumber(pkg.soldCount) },
    {
      key: 'active',
      header: 'On sale',
      render: (pkg) => (
        <Toggle
          defaultChecked={pkg.active}
          label={pkg.active ? 'On sale' : 'Off'}
          onChange={(on) => act(() => api.patch(`/admin/listing-packages/${pkg.id}`, { active: on }), on ? 'Package on sale' : 'Package taken off sale')}
        />
      ),
    },
  ]
  const body = (values: Record<string, string>) => ({
    name: values.name,
    listingCredits: Number(values.listingCredits),
    durationDays: Number(values.durationDays),
    priceKobo: toKobo(values.price),
  })
  return (
    <ResourcePage
      title="Listing packages"
      description="Bundles of listing credits sellers buy. Changing a price only affects new purchases."
      rows={data}
      loading={loading}
      error={error}
      columns={columns}
      getRowKey={(pkg) => pkg.id}
      searchText={(pkg) => pkg.name}
      createLabel="New package"
      createFields={listingPackageFields}
      onCreate={(values) => act(() => api.post('/admin/listing-packages', body(values)), 'Package created')}
      editFields={listingPackageFields}
      initialValues={(pkg) => ({ name: pkg.name, listingCredits: String(pkg.listingCredits), durationDays: String(pkg.durationDays), price: toNaira(pkg.priceKobo) })}
      onEdit={(pkg, values) => act(() => api.patch(`/admin/listing-packages/${pkg.id}`, body(values)), 'Package saved')}
    />
  )
}

/** The running placements in one featured slot. Staff place a live listing into a free slot, or end one early. */
function PlacementsDialog({ slot, onClose, onChanged }: { slot: FeaturedPackage | null; onClose: () => void; onChanged: () => void }) {
  const placements = useApi<Placement[]>(slot ? `/admin/featured-packages/${slot.id}/placements` : null)
  const listings = useApi<Page<Listing>>(slot ? '/admin/listings?status=ACTIVE&pageSize=100' : null)
  const act = useAction(() => {
    placements.reload()
    onChanged()
  })
  const [listingId, setListingId] = useState('')
  const [days, setDays] = useState('')
  const free = slot ? slot.slots - slot.slotsTaken : 0

  return (
    <Modal open={slot !== null} title={slot ? `${slot.name}: ${slot.placement}` : ''} onClose={onClose}>
      {slot && (
        <>
          <p className="muted">{free > 0 ? `${free} of ${slot.slots} slots free.` : 'Every slot is taken right now.'}</p>
          {placements.error && <Notice>{placements.error}</Notice>}
          <ul className="list" style={{ margin: '0 -20px' }}>
            {(placements.data ?? []).length === 0 && <li className="muted">Nothing is running in this slot.</li>}
            {(placements.data ?? []).map((placement) => (
              <li key={placement.id}>
                <span className="list-grow">
                  <span className="cell-title">{placement.listingTitle}</span>
                  <span className="cell-sub">Until {formatDate(placement.endsAt)}</span>
                </span>
                <Button size="sm" variant="danger" onClick={() => act(() => api.del(`/admin/featured-placements/${placement.id}`), 'Placement ended')}>
                  End early
                </Button>
              </li>
            ))}
          </ul>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault()
              act(
                () => api.post(`/admin/featured-packages/${slot.id}/placements`, { listingId, ...(days ? { days: Number(days) } : {}) }),
                'Listing placed in the slot',
              )
            }}
          >
            <div className="wide">
              <Field label="Live advertisement">
                <select value={listingId} required onChange={(event) => setListingId(event.target.value)}>
                  <option value="">Choose an advertisement</option>
                  {(listings.data?.items ?? []).map((listing) => (
                    <option key={listing.id} value={listing.id}>
                      {listing.title}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Days" hint={`Leave empty for the slot's ${slot.durationDays} days`}>
              <input type="number" min={1} value={days} onChange={(event) => setDays(event.target.value)} />
            </Field>
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <Button variant="primary" type="submit" disabled={!listingId || free <= 0}>
                Place in slot
              </Button>
            </div>
          </form>
        </>
      )}
    </Modal>
  )
}

const featuredFields: CreateField[] = [
  { name: 'name', label: 'Slot name', required: true },
  { name: 'placement', label: 'Where it shows', required: true },
  { name: 'durationDays', label: 'Duration (days)', kind: 'number', required: true },
  { name: 'price', label: 'Price (₦)', kind: 'number', required: true },
  { name: 'slots', label: 'Number of slots', kind: 'number', required: true },
]

// Paid spots at the top of the app. Each one shows how many slots are still free.
export function FeaturedPackagesPage() {
  const { data, error, loading, reload } = useApi<FeaturedPackage[]>('/admin/featured-packages')
  const act = useAction(reload)
  const [slot, setSlot] = useState<FeaturedPackage | null>(null)
  const body = (values: Record<string, string>) => ({
    name: values.name,
    placement: values.placement,
    durationDays: Number(values.durationDays),
    priceKobo: toKobo(values.price),
    slots: Number(values.slots),
  })
  const columns: Column<FeaturedPackage>[] = [
    { key: 'name', header: 'Slot', render: (pkg) => <span className="cell-title">{pkg.name}</span> },
    { key: 'placement', header: 'Where it shows', render: (pkg) => pkg.placement },
    { key: 'duration', header: 'Lasts', render: (pkg) => `${pkg.durationDays} days` },
    { key: 'price', header: 'Price', align: 'right', render: (pkg) => formatKobo(pkg.priceKobo) },
    {
      key: 'slots',
      header: 'Slots taken',
      render: (pkg) => (
        <span className="num">
          {pkg.slotsTaken} / {pkg.slots}
          {pkg.slotsTaken >= pkg.slots && <span className="cell-sub">Full</span>}
        </span>
      ),
    },
    {
      key: 'active',
      header: 'On sale',
      render: (pkg) => (
        <Toggle
          defaultChecked={pkg.active}
          label={pkg.active ? 'On sale' : 'Off'}
          onChange={(on) => act(() => api.patch(`/admin/featured-packages/${pkg.id}`, { active: on }), on ? 'Slot on sale' : 'Slot taken off sale')}
        />
      ),
    },
  ]
  return (
    <>
      <ResourcePage
        title="Featured packages"
        description="Paid spots at the top of the app. Open a slot to see what is running in it and place listings."
        rows={data}
        loading={loading}
        error={error}
        columns={columns}
        getRowKey={(pkg) => pkg.id}
        searchText={(pkg) => `${pkg.name} ${pkg.placement}`}
        createLabel="New slot"
        createFields={featuredFields}
        onCreate={(values) => act(() => api.post('/admin/featured-packages', body(values)), 'Slot created')}
        editFields={featuredFields}
        initialValues={(pkg) => ({ name: pkg.name, placement: pkg.placement, durationDays: String(pkg.durationDays), price: toNaira(pkg.priceKobo), slots: String(pkg.slots) })}
        onEdit={(pkg, values) => act(() => api.patch(`/admin/featured-packages/${pkg.id}`, body(values)), 'Slot saved')}
        rowActions={(pkg) => (
          <Button size="sm" onClick={() => setSlot(pkg)}>
            Placements
          </Button>
        )}
      />
      <PlacementsDialog slot={slot} onClose={() => setSlot(null)} onChanged={reload} />
    </>
  )
}

// Packages sellers hold, with the credits they still have.
export function UserPackagesPage() {
  const list = usePagedList<UserPackage>('/admin/user-packages', [
    { id: 'active', label: 'Active', params: { status: 'ACTIVE' } },
    { id: 'expired', label: 'Expired', params: { status: 'EXPIRED' } },
    { id: 'cancelled', label: 'Cancelled', params: { status: 'CANCELLED' } },
  ])
  const customers = useApi<Page<Customer>>('/admin/customers?pageSize=100')
  const packages = useApi<ListingPackage[]>('/admin/listing-packages')
  const act = useAction(list.reload)
  const fields: CreateField[] = [
    {
      name: 'userId',
      label: 'Seller',
      kind: 'select',
      required: true,
      options: (customers.data?.items ?? []).map((customer) => ({ value: customer.id, label: `${customer.name} (${customer.email})` })),
    },
    {
      name: 'listingPackageId',
      label: 'Package',
      kind: 'select',
      required: true,
      options: (packages.data ?? []).filter((pkg) => pkg.active).map((pkg) => ({ value: pkg.id, label: pkg.name })),
    },
  ]
  const columns: Column<UserPackage>[] = [
    { key: 'user', header: 'Seller', render: (item) => <span className="cell-title">{item.userName}</span> },
    { key: 'package', header: 'Package', render: (item) => item.packageName },
    { key: 'credits', header: 'Credits left', align: 'right', render: (item) => formatNumber(item.creditsLeft) },
    { key: 'expires', header: 'Expires', render: (item) => formatDate(item.expiresAt) },
    { key: 'status', header: 'Status', render: (item) => <StatusBadge status={item.status} /> },
  ]
  return (
    <ResourcePage
      title="User packages"
      description="Packages sellers hold. Grant one by hand, or cancel an active one."
      rows={list.items}
      loading={list.loading}
      error={list.error}
      columns={columns}
      getRowKey={(item) => item.id}
      searchText={(item) => item.userName}
      tabs={list.tabList}
      server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
      pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
      createLabel="Grant package"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/user-packages', values), 'Package granted')}
      rowActions={(item) =>
        item.status === 'ACTIVE' ? (
          <Button size="sm" variant="danger" onClick={() => act(() => api.post(`/admin/user-packages/${item.id}/cancel`), 'Package cancelled')}>
            Cancel
          </Button>
        ) : null
      }
    />
  )
}

