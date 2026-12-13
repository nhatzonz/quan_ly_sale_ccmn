import { createBrowserRouter, Navigate } from 'react-router'
import { FullPageSpin, HomeRedirect, RequireAuth, RequireRole } from './auth/guards'
import { AdminLayout } from './layouts/AdminLayout'
import { CtvLayout } from './layouts/CtvLayout'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { LoginPage } from './pages/LoginPage'

/** Trang admin tải khi mở lần đầu, để CTV dùng điện thoại không phải tải phần của admin */
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    hydrateFallbackElement: <FullPageSpin />,
    children: [
      { path: '/', element: <HomeRedirect /> },
      { path: '/doi-mat-khau', element: <ChangePasswordPage /> },
      {
        path: '/admin',
        element: (
          <RequireRole role="ADMIN">
            <AdminLayout />
          </RequireRole>
        ),
        children: [
          // Mặc định mở trang Phòng
          { index: true, element: <Navigate to="phong" replace /> },
          {
            path: 'tong-quan',
            lazy: async () => ({ Component: (await import('./pages/admin/DashboardPage')).DashboardPage }),
          },
          {
            path: 'tong-quan/cong-ty',
            lazy: async () => ({
              Component: (await import('./pages/admin/CompanyPayReportPage')).CompanyPayReportPage,
            }),
          },
          {
            path: 'tong-quan/tra-ctv',
            lazy: async () => ({ Component: (await import('./pages/admin/CtvPayReportPage')).CtvPayReportPage }),
          },
          { path: 'phong', lazy: async () => ({ Component: (await import('./pages/admin/DealsPage')).DealsPage }) },
          {
            path: 'khach-hen',
            lazy: async () => ({ Component: (await import('./pages/ViewingsPage')).AdminViewingsPage }),
          },
          {
            path: 'phong/them',
            lazy: async () => ({ Component: (await import('./pages/admin/DealFormPage')).DealFormPage }),
          },
          {
            path: 'phong/:id',
            lazy: async () => ({ Component: (await import('./pages/admin/DealFormPage')).DealFormPage }),
          },
          {
            path: 'thanh-toan',
            lazy: async () => ({ Component: (await import('./pages/admin/PayoutsPage')).PayoutsPage }),
          },
          {
            path: 'thuong-ctv',
            lazy: async () => ({ Component: (await import('./pages/admin/BonusPages')).CtvBonusPage }),
          },
          {
            path: 'thuong-cong-ty',
            lazy: async () => ({ Component: (await import('./pages/admin/BonusPages')).CompanyBonusPage }),
          },
          {
            path: 'lich-su',
            lazy: async () => ({ Component: (await import('./pages/admin/MoneyHistoryPage')).MoneyHistoryPage }),
          },
          { path: 'ctv', lazy: async () => ({ Component: (await import('./pages/admin/CtvListPage')).CtvListPage }) },
          {
            path: 'ctv/them',
            lazy: async () => ({ Component: (await import('./pages/admin/CtvFormPage')).CtvFormPage }),
          },
          {
            path: 'ctv/:id',
            lazy: async () => ({ Component: (await import('./pages/admin/CtvFormPage')).CtvFormPage }),
          },
          {
            path: 'nhap-excel',
            lazy: async () => ({ Component: (await import('./pages/admin/ImportPage')).ImportPage }),
          },
          {
            path: 'cai-dat',
            lazy: async () => ({ Component: (await import('./pages/admin/SettingsPage')).SettingsPage }),
          },
          { path: '*', element: <Navigate to="/admin" replace /> },
        ],
      },
      {
        path: '/ctv',
        element: (
          <RequireRole role="CTV">
            <CtvLayout />
          </RequireRole>
        ),
        children: [
          { index: true, lazy: async () => ({ Component: (await import('./pages/ctv/CtvHomePage')).CtvHomePage }) },
          {
            path: 'khach-hen',
            lazy: async () => ({ Component: (await import('./pages/ViewingsPage')).CtvViewingsPage }),
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
