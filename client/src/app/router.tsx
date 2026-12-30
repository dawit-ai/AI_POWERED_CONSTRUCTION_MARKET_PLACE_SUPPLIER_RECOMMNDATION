import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/app-shell'
import { ProtectedRoute } from '@/features/auth/protected-route'
import { AccountPage } from '@/pages/account-page'
import { AdminAuditPage } from '@/pages/admin-audit-page'
import { AdminCatalogPage } from '@/pages/admin-catalog-page'
import { AdminProposalsPage } from '@/pages/admin-proposals-page'
import { AdminSuppliersPage } from '@/pages/admin-suppliers-page'
import { AdminUsersPage } from '@/pages/admin-users-page'
import { BuyerAddressesPage } from '@/pages/buyer-addresses-page'
import { BuyerProfilePage } from '@/pages/buyer-profile-page'
import { CatalogPage } from '@/pages/catalog-page'
import { ForgotPasswordPage } from '@/pages/forgot-password-page'
import { HomePage } from '@/pages/home-page'
import { LoginPage } from '@/pages/login-page'
import { NotFoundPage } from '@/pages/not-found-page'
import { RegisterBuyerPage } from '@/pages/register-buyer-page'
import { RegisterSupplierPage } from '@/pages/register-supplier-page'
import { RecommendationPage } from '@/pages/recommendation-page'
import { ResendVerificationPage } from '@/pages/resend-verification-page'
import { ResetPasswordPage } from '@/pages/reset-password-page'
import { SupplierLocationPage } from '@/pages/supplier-location-page'
import { SupplierOffersPage } from '@/pages/supplier-offers-page'
import { SupplierProfilePage } from '@/pages/supplier-profile-page'
import { SupplierProposalsPage } from '@/pages/supplier-proposals-page'
import { VerifyEmailPage } from '@/pages/verify-email-page'

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="catalog" element={<CatalogPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register/buyer" element={<RegisterBuyerPage />} />
          <Route path="register/supplier" element={<RegisterSupplierPage />} />
          <Route path="verify-email" element={<VerifyEmailPage />} />
          <Route path="resend-verification" element={<ResendVerificationPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="account" element={<AccountPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['buyer']} />}>
            <Route path="buyer/profile" element={<BuyerProfilePage />} />
            <Route path="buyer/addresses" element={<BuyerAddressesPage />} />
            <Route path="buyer/recommendations" element={<RecommendationPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['supplier']} />}>
            <Route path="supplier/profile" element={<SupplierProfilePage />} />
            <Route path="supplier/location" element={<SupplierLocationPage />} />
            <Route path="supplier/offers" element={<SupplierOffersPage />} />
            <Route path="supplier/proposals" element={<SupplierProposalsPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="admin/catalog" element={<AdminCatalogPage />} />
            <Route path="admin/proposals" element={<AdminProposalsPage />} />
            <Route path="admin/suppliers" element={<AdminSuppliersPage />} />
            <Route path="admin/users" element={<AdminUsersPage />} />
            <Route path="admin/audit" element={<AdminAuditPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
