import {
  BadgeCheck,
  Boxes,
  Building2,
  CreditCard,
  FolderTree,
  Flag,
  Globe,
  LayoutDashboard,
  LocateFixed,
  Landmark,
  Megaphone,
  Map,
  MessageSquareText,
  Package,
  Ruler,
  ScrollText,
  Scale,
  Settings2,
  ShieldCheck,
  Shield,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Tag,
  Truck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** The staff permission that shows this screen. Matches the API's permission keys. */
  permission: string
  end?: boolean
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

// One place to add a screen to the sidebar. Routes for these live in App.tsx.
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view', end: true }],
  },
  {
    label: 'Marketplace',
    items: [
      { to: '/listings', label: 'Advertisements', icon: Tag, permission: 'listings.moderate' },
      { to: '/catalogue/categories', label: 'Categories', icon: FolderTree, permission: 'catalogue.manage' },
      { to: '/catalogue/brands', label: 'Brands', icon: BadgeCheck, permission: 'catalogue.manage' },
      { to: '/catalogue/sizes', label: 'Sizes', icon: Ruler, permission: 'catalogue.manage' },
      { to: '/catalogue/conditions', label: 'Conditions', icon: Sparkles, permission: 'catalogue.manage' },
      { to: '/catalogue/custom-fields', label: 'Custom fields', icon: SlidersHorizontal, permission: 'catalogue.manage' },
    ],
  },
  {
    label: 'Packages',
    items: [
      { to: '/packages/listing', label: 'Listing packages', icon: Package, permission: 'packages.manage' },
      { to: '/packages/featured', label: 'Featured packages', icon: Star, permission: 'packages.manage' },
      { to: '/packages/user', label: 'User packages', icon: Boxes, permission: 'packages.manage' },
    ],
  },
  {
    label: 'Sellers',
    items: [
      { to: '/sellers', label: 'Sellers', icon: Store, permission: 'sellers.verify' },
      { to: '/sellers/verification', label: 'Verification', icon: ShieldCheck, permission: 'sellers.verify' },
      { to: '/sellers/reviews', label: 'Reviews', icon: MessageSquareText, permission: 'reports.resolve' },
      { to: '/sellers/reports', label: 'Reports', icon: Flag, permission: 'reports.resolve' },
    ],
  },
  {
    label: 'Orders',
    items: [
      { to: '/orders', label: 'Orders', icon: ShoppingBag, permission: 'orders.manage' },
      { to: '/orders/disputes', label: 'Disputes', icon: Scale, permission: 'disputes.resolve' },
      { to: '/orders/settings', label: 'Order settings', icon: Settings2, permission: 'settings.manage' },
    ],
  },
  {
    label: 'Fulfilment',
    items: [
      { to: '/fulfilment', label: 'Deliveries', icon: Truck, permission: 'orders.manage' },
      { to: '/fulfilment/regions', label: 'Delivery regions', icon: Map, permission: 'orders.manage' },
    ],
  },
  {
    label: 'Payments',
    items: [
      { to: '/payments/transactions', label: 'Transactions', icon: CreditCard, permission: 'orders.manage' },
      { to: '/payments/payouts', label: 'Payouts', icon: Wallet, permission: 'payouts.approve' },
    ],
  },
  {
    label: 'Locations',
    items: [
      { to: '/locations/countries', label: 'Countries', icon: Globe, permission: 'catalogue.manage' },
      { to: '/locations/states', label: 'States', icon: Landmark, permission: 'catalogue.manage' },
      { to: '/locations/cities', label: 'Cities', icon: Building2, permission: 'catalogue.manage' },
      { to: '/locations/areas', label: 'Areas', icon: LocateFixed, permission: 'catalogue.manage' },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/customers', label: 'Customers', icon: Users, permission: 'customers.manage' },
      { to: '/team/staff', label: 'Staff', icon: UserCog, permission: 'staff.manage' },
      { to: '/team/roles', label: 'Roles', icon: Shield, permission: 'staff.manage' },
    ],
  },
  {
    label: 'Engagement',
    items: [{ to: '/notifications', label: 'Send notification', icon: Megaphone, permission: 'notifications.send' }],
  },
  {
    label: 'System',
    items: [{ to: '/audit', label: 'Audit log', icon: ScrollText, permission: 'audit.view' }],
  },
]
