import { Link, useParams } from 'react-router'
import { EyeOff, Eye, RotateCcw, Star, Trash2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, PageHeader, StatusBadge } from '../components/ui'
import type { Column } from '../components/ui'
import { ResourcePage } from '../components/ResourcePage'
import { usePagedList } from '../lib/usePagedList'
import { api, downloadCsv, withQuery } from '../lib/api'
import { formatDate, formatDateTime, formatKobo } from '../lib/format'
import { useAction } from '../lib/actions'
import { useApi } from '../lib/useApi'
import type { Listing, ListingDetail } from '../types'

/** The photo, or a soft colour block for listings without one yet. */
function Thumb({ listing }: { listing: Listing }) {
  if (listing.imageUrl) return <img className="thumb" src={listing.imageUrl} alt="" />
  return <span className="thumb" style={{ background: `hsl(${hueOf(listing.id)} 55% 84%)` }} aria-hidden="true" />
}

function hueOf(id: string): number {
  return [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360
}

const columns: Column<Listing>[] = [
  {
    key: 'title',
    header: 'Advertisement',
    render: (listing) => (
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <Thumb listing={listing} />
        <div style={{ minWidth: 0 }}>
          <Link className="cell-title" to={`/listings/${listing.id}`}>
            {listing.title}
          </Link>
          <span className="cell-sub">{listing.state}</span>
        </div>
      </div>
    ),
  },
  { key: 'seller', header: 'Seller', render: (listing) => listing.sellerName },
  { key: 'category', header: 'Category', render: (listing) => listing.categoryName },
  { key: 'price', header: 'Price', align: 'right', render: (listing) => formatKobo(listing.priceKobo) },
  {
    key: 'status',
    header: 'Status',
    render: (listing) => (
      <span className="row" style={{ gap: 6 }}>
        <StatusBadge status={listing.status} />
        {listing.featured && <Badge tone="brand">Featured</Badge>}
      </span>
    ),
  },
  {
    key: 'reports',
    header: 'Reports',
    align: 'right',
    render: (listing) => (listing.reportCount > 0 ? <Badge tone="danger">{listing.reportCount}</Badge> : <span className="muted">0</span>),
  },
  { key: 'created', header: 'Posted', render: (listing) => <span className="muted">{formatDate(listing.createdAt)}</span> },
]

export function ListingsPage() {
  const list = usePagedList<Listing>('/admin/listings', [
    { id: 'all', label: 'All', params: {} },
    { id: 'live', label: 'Live', params: { status: 'ACTIVE,RESERVED' } },
    { id: 'drafts', label: 'Drafts', params: { status: 'DRAFT' } },
    { id: 'hidden', label: 'Hidden or removed', params: { status: 'HIDDEN,REMOVED' } },
    { id: 'reported', label: 'Reported', params: { reported: 'true' } },
    { id: 'featured', label: 'Featured', params: { featured: 'true' } },
  ])
  return (
    <ResourcePage
      title="Advertisements"
      description="Every listing on the app. Review, feature, hide or remove them here."
      rows={list.items}
      loading={list.loading}
      error={list.error}
      columns={columns}
      getRowKey={(listing) => listing.id}
      searchText={(listing) => listing.title}
      tabs={list.tabList}
      server={{ tab: list.tab, onTab: list.setTab, query: list.query, onQuery: list.setQuery }}
      pager={{ total: list.total, page: list.page, pageSize: list.pageSize, onPage: list.setPage }}
      onExport={() => downloadCsv(withQuery('/admin/exports/listings', list.filters), 'advertisements.csv')}
    />
  )
}

export function ListingDetailPage() {
  const { listingId } = useParams()
  const { data: listing, error, reload } = useApi<ListingDetail>(listingId ? `/admin/listings/${listingId}` : null)
  const act = useAction(reload)

  if (!listing) {
    return (
      <Card>
        <EmptyState title={error ? 'Could not load this advertisement' : 'Loading…'} text={error ?? undefined} />
      </Card>
    )
  }

  const id = listing.id
  return (
    <>
      <div className="crumb">
        <Link className="text-link" to="/listings">
          Advertisements
        </Link>{' '}
        / {listing.id.slice(-6)}
      </div>
      <PageHeader
        title={listing.title}
        description={`Posted ${formatDateTime(listing.createdAt)} by ${listing.sellerName}`}
        actions={
          <>
            <StatusBadge status={listing.status} />
            <Button icon={<Star size={16} />} onClick={() => act(() => api.post(`/admin/listings/${id}/feature`, { featured: !listing.featured }), listing.featured ? 'Removed from featured' : 'Featured')}>
              {listing.featured ? 'Unfeature' : 'Feature'}
            </Button>
            {listing.status === 'ACTIVE' && (
              <Button icon={<EyeOff size={16} />} onClick={() => act(() => api.post(`/admin/listings/${id}/hide`), 'Advertisement hidden')}>
                Hide
              </Button>
            )}
            {listing.status === 'HIDDEN' && (
              <Button icon={<Eye size={16} />} onClick={() => act(() => api.post(`/admin/listings/${id}/unhide`), 'Advertisement shown again')}>
                Show again
              </Button>
            )}
            {listing.status === 'REMOVED' ? (
              <Button icon={<RotateCcw size={16} />} onClick={() => act(() => api.post(`/admin/listings/${id}/restore`), 'Advertisement restored')}>
                Restore
              </Button>
            ) : (
              listing.status !== 'SOLD' && (
                <Button
                  variant="danger"
                  icon={<Trash2 size={16} />}
                  onClick={() => {
                    if (window.confirm('Remove this advertisement from the app?')) act(() => api.post(`/admin/listings/${id}/remove`), 'Advertisement removed')
                  }}
                >
                  Remove
                </Button>
              )
            )}
          </>
        }
      />

      <div className="split">
        <div className="stack">
          {listing.imageUrls.length > 0 ? (
            <div className="package-grid">
              {listing.imageUrls.map((url) => (
                <img key={url} src={url} alt="" style={{ width: '100%', borderRadius: 12, border: '1px solid var(--line)' }} />
              ))}
            </div>
          ) : (
            <div className="price-tile" style={{ background: `hsl(${hueOf(id)} 45% 60%)` }} role="img" aria-label="No photos yet">
              No photos yet
            </div>
          )}
          <Card title="Description">
            <p>{listing.description}</p>
          </Card>
          <Card title="Reports" flush>
            {listing.reports.length === 0 ? (
              <EmptyState title="No reports" text="Buyers haven't flagged this listing." />
            ) : (
              <ul className="list">
                {listing.reports.map((report) => (
                  <li key={report.id}>
                    <span className="list-grow">
                      <span className="cell-title">{report.reason}</span>
                      <span className="cell-sub">
                        Reported by {report.reporterName} · {formatDate(report.createdAt)}
                      </span>
                    </span>
                    <StatusBadge status={report.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card title="Details">
            <dl className="kv">
              <dt>Price</dt>
              <dd>{formatKobo(listing.priceKobo)}</dd>
              <dt>Category</dt>
              <dd>{listing.categoryName}</dd>
              <dt>Condition</dt>
              <dd>{listing.conditionName}</dd>
              <dt>Location</dt>
              <dd>{listing.state}</dd>
              <dt>Featured placements</dt>
              <dd>{listing.placements.length ? listing.placements.map((p) => p.featuredPackageName).join(', ') : 'None running'}</dd>
            </dl>
          </Card>

          <Card title="Seller">
            <dl className="kv">
              <dt>Shop</dt>
              <dd>{listing.seller.shopName ?? 'No shop name'}</dd>
              <dt>Verified</dt>
              <dd>{listing.seller.verified ? 'Yes' : 'No'}</dd>
              <dt>Account</dt>
              <dd>
                <StatusBadge status={listing.seller.status} />
              </dd>
            </dl>
            <Link className="text-link" to="/sellers">
              Open sellers
            </Link>
          </Card>
        </div>
      </div>
    </>
  )
}

