// Shapes returned by the Sokoni API under /admin. Money is kobo. Dates are ISO strings.
// Keep in step with services/api/src/admin/*.service.ts.

export interface Listing {
  id: string;
  title: string;
  sellerName: string;
  categoryName: string;
  conditionName: string;
  priceKobo: number;
  status: string;
  featured: boolean;
  boostedUntil: string | null;
  state: string;
  imageUrl: string | null;
  reportCount: number;
  createdAt: string;
}

export interface ListingDetail extends Listing {
  description: string;
  imageUrls: string[];
  seller: { id: string; shopName: string | null; verified: boolean; status: string };
  reports: { id: string; reason: string; reporterName: string; status: string; createdAt: string }[];
  placements: { id: string; featuredPackageName: string; endsAt: string }[];
}

export interface Order {
  id: string;
  listingId: string;
  listingTitle: string;
  buyerName: string;
  sellerName: string;
  status: string;
  itemPriceKobo: number;
  deliveryFeeKobo: number;
  buyerProtectionFeeKobo: number;
  buyerTotalKobo: number;
  sellerCommissionKobo: number;
  sellerEarningsKobo: number;
  courier: string;
  trackingCode: string | null;
  city: string;
  createdAt: string;
  shipByAt: string | null;
}

export interface Dispute {
  id: string;
  orderId: string;
  openedBy: string;
  reason: string;
  status: string;
  openedAt: string;
  resolution: string | null;
}

export interface OrderDetail extends Order {
  buyerId: string;
  sellerId: string;
  events: { fromStatus: string | null; toStatus: string; actorType: string; at: string }[];
  payment: { status: string; txRef: string } | null;
  disputes: Dispute[];
  canCancel: boolean;
  canRefund: boolean;
  canResolveDispute: boolean;
}

export interface Transaction {
  id: string;
  txRef: string;
  orderId: string;
  buyerName: string;
  amountKobo: number;
  status: string;
  createdAt: string;
}

export interface Payout {
  id: string;
  reference: string;
  sellerName: string;
  bankName: string;
  accountLast4: string;
  amountKobo: number;
  status: string;
  requestedAt: string;
  failureReason: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  parentName: string | null;
  listingCount: number;
  active: boolean;
}

export interface Brand {
  id: string;
  name: string;
  listingCount: number;
  active: boolean;
}

export interface Size {
  id: string;
  label: string;
  group: string;
  position: number;
}

export interface Condition {
  id: string;
  name: string;
  rank: number;
  listingCount: number;
}

export interface CustomField {
  id: string;
  name: string;
  type: string;
  required: boolean;
  helpText: string | null;
  options: string[];
  categoryIds: string[];
  categoryNames: string;
  optionCount: number;
}

export interface ListingPackage {
  id: string;
  name: string;
  listingCredits: number;
  durationDays: number;
  priceKobo: number;
  soldCount: number;
  active: boolean;
}

export interface FeaturedPackage {
  id: string;
  name: string;
  placement: string;
  durationDays: number;
  priceKobo: number;
  slots: number;
  slotsTaken: number;
  active: boolean;
}

export interface Placement {
  id: string;
  listingId: string;
  listingTitle: string;
  startsAt: string;
  endsAt: string;
}

export interface UserPackage {
  id: string;
  userName: string;
  packageName: string;
  status: string;
  creditsLeft: number;
  expiresAt: string;
}

export interface Seller {
  id: string;
  shopName: string;
  ownerName: string;
  email: string;
  state: string;
  listingCount: number;
  salesCount: number;
  rating: number;
  verified: boolean;
  status: string;
  joinedAt: string;
}

export interface Verification {
  id: string;
  userId: string;
  sellerName: string;
  shopName: string;
  idType: string;
  bankAccountName: string;
  status: string;
  submittedAt: string;
  rejectionReason: string | null;
}

export interface Review {
  id: string;
  reviewerName: string;
  sellerName: string;
  orderId: string;
  rating: number;
  comment: string;
  hidden: boolean;
  createdAt: string;
}

export interface Report {
  id: string;
  targetType: 'LISTING' | 'USER';
  targetName: string;
  reporterName: string;
  reason: string;
  status: string;
  createdAt: string;
  listingId: string | null;
  targetUserId: string | null;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  orderCount: number;
  spendKobo: number;
  status: string;
  joinedAt: string;
}

export interface Staff {
  id: string;
  name: string;
  email: string;
  role: string;
  roleName: string;
  status: string;
  lastActiveAt: string;
}

export interface StaffInvite {
  staff: Staff;
  setupToken: string;
  expiresAt: string;
}

export interface Roles {
  permissions: { key: string; label: string }[];
  roles: { key: string; name: string; description: string; memberCount: number; permissions: string[]; system: boolean }[];
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  title: string;
  audience: string;
  channel: string;
  status: string;
  recipients: number;
  delivered: number;
  failed: number;
  sentAt: string;
}

/** One page of a list from the API, with the total across all pages. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Country {
  id: string;
  name: string;
  code: string;
  active: boolean;
  stateCount: number;
}

export interface State {
  id: string;
  name: string;
  countryName: string;
  cityCount: number;
  active: boolean;
}

export interface City {
  id: string;
  name: string;
  stateName: string;
  areaCount: number;
  active: boolean;
}

export interface Area {
  id: string;
  name: string;
  cityName: string;
  stateName: string;
  deliveryZone: string;
  deliverable: boolean;
}

export interface DeliveryRegion {
  id: string;
  name: string;
  states: string[];
  couriers: string[];
  baseFeeKobo: number;
  etaText: string;
  active: boolean;
}

export interface FeeSettings {
  sellerCommissionPercent: number;
  buyerProtectionPercent: number;
  minimumProtectionFeeKobo: number;
  shipByDays: number;
  autoConfirmDays: number;
  payoutHoldDays: number;
  minimumPayoutKobo: number;
}

export interface FeeChange {
  id: string;
  effectiveFrom: string;
  commissionPercent: number;
  protectionPercent: number;
  changedBy: string;
}

export interface Dashboard {
  stats: {
    salesTodayKobo: number;
    salesTodayDelta: number;
    ordersToday: number;
    ordersTodayDelta: number;
    activeListings: number;
    pendingVerifications: number;
    openReports: number;
    openDisputes: number;
    payoutsWaitingKobo: number;
    payoutsWaitingCount: number;
  };
  revenueLast14Days: { label: string; value: number }[];
  orderPipeline: { label: string; value: number }[];
  recentOrders: Order[];
  newestSellers: { id: string; shopName: string; ownerName: string; state: string; status: string }[];
}
