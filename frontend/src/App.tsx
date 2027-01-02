import { BrowserRouter, Navigate, Routes, Route, useLocation } from 'react-router-dom'
import LandingPage from './components/screens/LandingPage/LandingPage'
import { LoginPage, SignUpPage } from './components/screens/Auth/AuthPages'
import { AuthCallback, RequireRole } from './components/auth/routing'
import { AUTH_CALLBACK_PATH } from './lib/keycloak'
import BuyerMessagesPage from './components/screens/Buyer/MessagesPage'
import BuyerLayout from './components/screens/Buyer/BuyerLayout'
import BuyerHome from './components/screens/Buyer/BuyerHome'
import DemandsPage from './components/screens/Buyer/DemandsPage'
import DemandDetailPage from './components/screens/Buyer/DemandDetailPage'
import DemandFormPage from './components/screens/Buyer/DemandFormPage'
import DeliveryPointsPage from './components/screens/Buyer/DeliveryPointsPage'
import SupplyMarketPage from './components/screens/Buyer/SupplyMarketPage'
import MarketLotPage from './components/screens/Buyer/MarketLotPage'
import BuyOrderFormPage from './components/screens/Buyer/BuyOrderFormPage'
import BuyOrderDetailPage from './components/screens/Buyer/BuyOrderDetailPage'
import { TransactionsPage, TransactionDetailPage } from './components/screens/Buyer/TransactionsPage'
import { ContractPage, ToContract } from './components/lifecycle/contract/shared/ContractPage'
import { ContractsPage } from './components/lifecycle/contract/shared/ContractsPage'
import CompanyPage from './components/screens/Buyer/CompanyPage'
import BuyOrdersPage from './components/screens/Buyer/BuyOrdersPage'
import BuyerAuctionsPage from './components/screens/Buyer/AuctionsPage'
import BuyerAuctionDetailPage from './components/screens/Buyer/AuctionDetailPage'
import SupplierLayout from './components/screens/Supplier/SupplierLayout'
import SupplierHome, { SupplierMessagesPage } from './components/screens/Supplier/HomePage'
import ProfilePage from './components/profile/ProfilePage'
import UserPublicProfilePage from './components/parties/UserPublicProfilePage'
import SupplierVerificationPage from './components/screens/Supplier/VerificationPage'
import SupplierAreasPage from './components/screens/Supplier/AreasPage'
import SupplierPlansPage from './components/screens/Supplier/supply/PlansPage'
import SupplierPlanFormPage from './components/screens/Supplier/supply/PlanFormPage'
import SupplierLotsPage from './components/screens/Supplier/supply/LotsPage'
import SupplierLotEditorPage, { LotEditRoute as SupplierLotEditRoute } from './components/screens/Supplier/supply/LotEditorPage'
import SupplierLotDetailPage from './components/screens/Supplier/supply/LotDetailPage'
import SupplierSellOrdersPage from './components/screens/Supplier/SellOrdersPage'
import { DemandsPage as SupplierDemandsPage } from './components/screens/Supplier/DemandsPages'
import { DemandDetailPage as SupplierDemandDetailPage } from './components/screens/Supplier/demands/DemandDetailPage'
import { AuctionsPage as SupplierAuctionsPage } from './components/screens/Supplier/AuctionsPages'
import { AuctionFormPage as SupplierAuctionFormPage } from './components/screens/Supplier/auctions/AuctionFormPage'
import { AuctionDetailPage as SupplierAuctionDetailPage } from './components/screens/Supplier/auctions/AuctionDetailPage'
import { TransactionsPage as SupplierTransactionsPage, TransactionDetailPage as SupplierTransactionDetailPage } from './components/screens/Supplier/TransactionsPages'
import CoordinatorLayout from './components/screens/Coordinator/CoordinatorLayout'
import { CasesPage, CoordinatorHome, LogisticsDirectoryPage, SessionsPage, TransactionsMonitorPage, VerificationQueuePage, VerificationReviewPage } from './components/screens/Coordinator/CoordinatorPages'
import AdminLayout from './components/screens/Admin/AdminLayout'
import AdminHome from './components/screens/Admin/AdminHome'
import ProductsPage from './components/screens/Admin/ProductsPage'
import UsersPage from './components/screens/Admin/UsersPage'
import { PlannedPage } from './components/workspace/PlannedPage'
import PublicLayout from './components/workspace/PublicLayout'
import { ChatWidget } from './components/chatbot/ChatWidget'
import { Toaster } from './components/ui/sonner'
import { useLanguage } from './i18n'

// The producer and logistics areas became the supplier area (BRD: Supplier role; carriers have no account).
function LegacyProducerRedirect() {
  const location = useLocation()
  const rest = location.pathname.replace(/^\/producer/, '').replace(/^\/(batches|calendar).*/, '/lots').replace(/^\/(orders|deliveries).*/, '/transactions').replace(/^\/demand.*/, '/demands')
  return <Navigate to={`/supplier${rest}`} replace />
}

function App() {
  // A change of language renders the whole app again, in place.
  useLanguage()
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route element={<PublicLayout />}>
          <Route path="/guide" element={<PlannedPage />} />
          <Route path="/terms" element={<PlannedPage />} />
          <Route path="/privacy" element={<PlannedPage />} />
        </Route>
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path={AUTH_CALLBACK_PATH} element={<AuthCallback />} />
        <Route path="/producer/*" element={<LegacyProducerRedirect />} />
        <Route path="/logistics/*" element={<Navigate to="/" replace />} />
        <Route
          path="/supplier"
          element={
            <RequireRole role="SUPPLIER">
              <SupplierLayout />
            </RequireRole>
          }
        >
          <Route index element={<SupplierHome />} />
          <Route path="verification" element={<SupplierVerificationPage />} />
          <Route path="areas" element={<SupplierAreasPage />} />
          <Route path="areas/:id" element={<SupplierAreasPage />} />
          <Route path="plans" element={<SupplierPlansPage />} />
          <Route path="plans/new" element={<SupplierPlanFormPage />} />
          <Route path="plans/:id" element={<SupplierPlansPage />} />
          <Route path="plans/:id/edit" element={<SupplierPlanFormPage />} />
          <Route path="lots" element={<SupplierLotsPage />} />
          <Route path="lots/new" element={<SupplierLotEditorPage />} />
          <Route path="lots/:code" element={<SupplierLotDetailPage />} />
          <Route path="lots/:id/edit" element={<SupplierLotEditRoute />} />
          <Route path="market" element={<SupplyMarketPage viewer="supplier" />} />
          <Route path="market/:code" element={<MarketLotPage viewer="supplier" />} />
          <Route path="sell-orders" element={<SupplierSellOrdersPage />} />
          <Route path="demands" element={<SupplierDemandsPage />} />
          <Route path="demands/:code" element={<SupplierDemandDetailPage />} />
          <Route path="auctions" element={<SupplierAuctionsPage />} />
          <Route path="auctions/new" element={<SupplierAuctionFormPage />} />
          <Route path="auctions/:code" element={<SupplierAuctionDetailPage />} />
          <Route path="auctions/:code/edit" element={<SupplierAuctionFormPage />} />
          <Route path="transactions" element={<SupplierTransactionsPage />} />
          <Route path="transactions/:code" element={<SupplierTransactionDetailPage />} />
          <Route path="transactions/:code/term-sheet" element={<ToContract side="SUPPLIER" />} />
          <Route path="transactions/:code/contract" element={<ToContract side="SUPPLIER" />} />
          <Route path="term-sheets" element={<ToContract side="SUPPLIER" />} />
          <Route path="term-sheets/:code" element={<ToContract side="SUPPLIER" />} />
          <Route path="contracts" element={<ContractsPage side="SUPPLIER" />} />
          <Route path="contracts/:code" element={<ContractPage side="SUPPLIER" />} />
          <Route path="messages" element={<SupplierMessagesPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="users/:userId" element={<UserPublicProfilePage />} />
        </Route>
        <Route
          path="/buyer"
          element={
            <RequireRole role="BUYER">
              <BuyerLayout />
            </RequireRole>
          }
        >
          <Route index element={<BuyerHome />} />
          <Route path="market" element={<SupplyMarketPage />} />
          <Route path="market/:code" element={<MarketLotPage />} />
          <Route path="prices" element={<Navigate to="/buyer/market?tab=prices" replace />} />
          <Route path="orders" element={<BuyOrdersPage />} />
          <Route path="orders/new" element={<BuyOrderFormPage />} />
          <Route path="orders/:code" element={<BuyOrderDetailPage />} />
          <Route path="orders/:code/edit" element={<BuyOrderFormPage />} />
          <Route path="demands" element={<DemandsPage />} />
          <Route path="demands/new" element={<DemandFormPage />} />
          <Route path="demands/:code" element={<DemandDetailPage />} />
          <Route path="demands/:code/edit" element={<DemandFormPage />} />
          <Route path="auctions" element={<BuyerAuctionsPage />} />
          <Route path="auctions/:id" element={<BuyerAuctionDetailPage />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="transactions/:code" element={<TransactionDetailPage />} />
          <Route path="transactions/:code/term-sheet" element={<ToContract side="BUYER" />} />
          <Route path="transactions/:code/contract" element={<ToContract side="BUYER" />} />
          <Route path="term-sheets" element={<ToContract side="BUYER" />} />
          <Route path="term-sheets/:code" element={<ToContract side="BUYER" />} />
          <Route path="contracts" element={<ContractsPage side="BUYER" />} />
          <Route path="contracts/:code" element={<ContractPage side="BUYER" />} />
          <Route path="company" element={<CompanyPage />} />
          <Route path="delivery-points" element={<DeliveryPointsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="users/:userId" element={<UserPublicProfilePage />} />
          <Route path="messages" element={<BuyerMessagesPage />} />
          {/* Old links from the reserve/deposit prototype. */}
          <Route path="supply/*" element={<Navigate to="/buyer/market" replace />} />
          <Route path="deliveries/*" element={<Navigate to="/buyer/transactions" replace />} />
        </Route>
        <Route
          path="/coordinator"
          element={
            <RequireRole role="COORDINATOR">
              <CoordinatorLayout />
            </RequireRole>
          }
        >
          <Route index element={<CoordinatorHome />} />
          <Route path="verification" element={<VerificationQueuePage />} />
          {/* Old links: profiles and areas were two lists, and a review was found by its kind. */}
          <Route path="verification/profiles" element={<Navigate to="/coordinator/verification" replace />} />
          <Route path="verification/areas" element={<Navigate to="/coordinator/verification" replace />} />
          <Route path="verification/:kind/:id" element={<Navigate to="/coordinator/verification" replace />} />
          <Route path="verification/:id" element={<VerificationReviewPage />} />
          <Route path="sessions" element={<SessionsPage />} />
          <Route path="transactions" element={<TransactionsMonitorPage />} />
          <Route path="cases" element={<CasesPage />} />
          <Route path="logistics" element={<LogisticsDirectoryPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="users/:userId" element={<UserPublicProfilePage />} />
          <Route path="*" element={<Navigate to="/coordinator" replace />} />
        </Route>
        <Route
          path="/admin"
          element={
            <RequireRole role="ADMIN">
              <AdminLayout />
            </RequireRole>
          }
        >
          <Route index element={<AdminHome />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="users/:userId" element={<UserPublicProfilePage />} />
          {['quality', 'units', 'staff', 'guides', 'guides/:id', 'terms', 'terms/:id', 'privacy', 'knowledge'].map((path) => (
            <Route key={path} path={path} element={<PlannedPage />} />
          ))}
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
      <ChatWidget />
      <Toaster />
    </BrowserRouter>
  )
}

export default App
