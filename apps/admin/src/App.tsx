import { Route, Routes } from 'react-router'
import AppShell from './components/AppShell'
import { RequireSession } from './lib/session'
import { Card, EmptyState } from './components/ui'
import DashboardPage from './pages/Dashboard'
import { CategoriesPage, BrandsPage, SizesPage, ConditionsPage, CustomFieldsPage } from './pages/Catalogue'
import { ListingsPage, ListingDetailPage } from './pages/Listings'
import { ListingPackagesPage, FeaturedPackagesPage, UserPackagesPage } from './pages/Packages'
import { SellersPage, VerificationPage, SellerReviewsPage, SellerReportsPage } from './pages/Sellers'
import { OrdersPage, OrderDetailPage, DisputesPage, OrderSettingsPage } from './pages/Orders'
import { FulfilmentPage, DeliveryRegionsPage } from './pages/Fulfilment'
import { TransactionsPage, PayoutsPage } from './pages/Payments'
import { CountriesPage, StatesPage, CitiesPage, AreasPage } from './pages/Locations'
import { CustomersPage } from './pages/Customers'
import { StaffPage, RolesPage, AuditPage } from './pages/Team'
import { NotificationsPage } from './pages/Notifications'
import { LoginPage, SetupPage } from './pages/Login'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/setup" element={<SetupPage />} />

      <Route
        element={
          <RequireSession>
            <AppShell />
          </RequireSession>
        }
      >
        <Route index element={<DashboardPage />} />

        <Route path="listings" element={<ListingsPage />} />
        <Route path="listings/:listingId" element={<ListingDetailPage />} />

        <Route path="catalogue/categories" element={<CategoriesPage />} />
        <Route path="catalogue/brands" element={<BrandsPage />} />
        <Route path="catalogue/sizes" element={<SizesPage />} />
        <Route path="catalogue/conditions" element={<ConditionsPage />} />
        <Route path="catalogue/custom-fields" element={<CustomFieldsPage />} />

        <Route path="packages/listing" element={<ListingPackagesPage />} />
        <Route path="packages/featured" element={<FeaturedPackagesPage />} />
        <Route path="packages/user" element={<UserPackagesPage />} />

        <Route path="sellers" element={<SellersPage />} />
        <Route path="sellers/verification" element={<VerificationPage />} />
        <Route path="sellers/reviews" element={<SellerReviewsPage />} />
        <Route path="sellers/reports" element={<SellerReportsPage />} />

        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/disputes" element={<DisputesPage />} />
        <Route path="orders/settings" element={<OrderSettingsPage />} />
        <Route path="orders/:orderId" element={<OrderDetailPage />} />

        <Route path="fulfilment" element={<FulfilmentPage />} />
        <Route path="fulfilment/regions" element={<DeliveryRegionsPage />} />

        <Route path="payments/transactions" element={<TransactionsPage />} />
        <Route path="payments/payouts" element={<PayoutsPage />} />

        <Route path="locations/countries" element={<CountriesPage />} />
        <Route path="locations/states" element={<StatesPage />} />
        <Route path="locations/cities" element={<CitiesPage />} />
        <Route path="locations/areas" element={<AreasPage />} />

        <Route path="customers" element={<CustomersPage />} />
        <Route path="team/staff" element={<StaffPage />} />
        <Route path="team/roles" element={<RolesPage />} />

        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="audit" element={<AuditPage />} />

        <Route
          path="*"
          element={
            <Card>
              <EmptyState title="Page not found" text="This screen doesn't exist. Use the menu to find what you need." />
            </Card>
          }
        />
      </Route>
    </Routes>
  )
}
