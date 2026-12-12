import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App as AntApp, ConfigProvider } from 'antd'
import viVN from 'antd/locale/vi_VN'
import dayjs from 'dayjs'
import 'dayjs/locale/vi'
import { RouterProvider } from 'react-router'
import { ApiError } from './api/client'
import { BRAND } from './components/Logo'
import { router } from './router'
import './index.css'

dayjs.locale('vi')

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Lỗi đăng nhập / quyền thì không thử lại
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
      refetchOnWindowFocus: true,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ConfigProvider
        locale={viVN}
        theme={{
          token: {
            colorPrimary: BRAND.green,
            colorLink: BRAND.green,
            borderRadius: 8,
            fontFamily: "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
            // Chữ phụ, chữ gợi ý và viền đậm hơn mặc định để dễ nhìn
            colorTextSecondary: '#333333',
            colorTextTertiary: '#4a4a4a',
            colorTextDescription: '#4a4a4a',
            colorTextPlaceholder: '#7a7a7a',
            colorTextDisabled: '#6e6e6e',
            colorBorder: '#a8a8a8',
            colorBorderSecondary: '#dcdcdc',
          },
          components: {
            Layout: { siderBg: BRAND.greenDark },
            Menu: { darkItemBg: BRAND.greenDark, darkItemSelectedBg: BRAND.green },
            Table: { rowSelectedBg: '#eef7f1', rowSelectedHoverBg: '#e2f1e8' },
          },
        }}
      >
        <AntApp>
          <RouterProvider router={router} />
        </AntApp>
      </ConfigProvider>
    </QueryClientProvider>
  </StrictMode>,
)
