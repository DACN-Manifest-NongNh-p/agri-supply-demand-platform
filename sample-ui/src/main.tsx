import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom"
import "./index.css"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { AppShell } from "@/components/farmora/app-shell"
import { GalleryLayout } from "@/gallery/layout"
import { PAGES } from "@/gallery/pages"
import { BuyerHome, DemandDetail, LotDetail, Market } from "@/templates/buyer"
import { AdminUsers, CoordinatorHome, LoginPage, NotInSample, ReviewPage } from "@/templates/shared"
import { OrderDetail, OrderList } from "@/templates/orders"
import { LotForm, SupplierDemands, SupplierHome, SupplierLotDetail, SupplierLots, VerificationForm } from "@/templates/supplier"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TooltipProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<GalleryLayout />}>
            {PAGES.map((page) => (
              <Route key={page.path} path={page.path} element={<page.component />} />
            ))}
          </Route>
          <Route path="/mau/login" element={<LoginPage />} />
          <Route path="/mau/:area" element={<AppShell />}>
            <Route index element={<HomeOf />} />
            <Route path="lots" element={<SupplierLots />} />
            <Route path="lots/new" element={<LotForm />} />
            <Route path="lots/detail" element={<SupplierLotDetail />} />
            <Route path="verification" element={<VerificationForm />} />
            <Route path="market" element={<Market />} />
            <Route path="market/lot" element={<LotDetail />} />
            <Route path="demands" element={<Demands />} />
            <Route path="orders" element={<OrderList />} />
            <Route path="orders/:code" element={<OrderDetail />} />
            <Route path="review" element={<ReviewPage />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="*" element={<NotInSample />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster />
      </BrowserRouter>
    </TooltipProvider>
  </StrictMode>
)


function HomeOf() {
  const { area } = useParams()
  if (area === "buyer") return <BuyerHome />
  if (area === "coordinator") return <CoordinatorHome />
  if (area === "admin") return <AdminUsers />
  return <SupplierHome />
}

function Demands() {
  return useParams().area === "buyer" ? <DemandDetail /> : <SupplierDemands />
}
