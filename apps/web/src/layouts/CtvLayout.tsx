import { Layout } from 'antd'
import { Outlet } from 'react-router'
import { BRAND, Logo } from '../components/Logo'
import { UserMenu } from './UserMenu'

/** Khung trang CTV: thiết kế cho điện thoại, chỉ có thanh trên và nội dung */
export function CtvLayout() {
  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Header
        style={{
          background: BRAND.greenDark,
          padding: '0 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Logo size={32} textColor="#fff" />
        <div style={{ background: '#fff', borderRadius: 8, lineHeight: 'normal', padding: 2 }}>
          <UserMenu />
        </div>
      </Layout.Header>
      <Layout.Content style={{ padding: 12, maxWidth: 640, width: '100%', margin: '0 auto' }}>
        <Outlet />
      </Layout.Content>
    </Layout>
  )
}
