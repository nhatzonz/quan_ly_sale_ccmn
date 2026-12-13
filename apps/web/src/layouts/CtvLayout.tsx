import { CalendarOutlined, HomeOutlined } from '@ant-design/icons'
import { Layout } from 'antd'
import { NavLink, Outlet } from 'react-router'
import { BRAND, Logo } from '../components/Logo'
import { useIsMobile } from '../utils/responsive'
import { UserMenu } from './UserMenu'

/** Khung trang CTV: thiết kế cho điện thoại, thanh trên, hai mục (phòng, khách hẹn) và nội dung */
export function CtvLayout() {
  const isMobile = useIsMobile()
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
      <nav className="ctv-nav">
        <NavLink to="/ctv" end>
          <HomeOutlined /> Phòng của bạn
        </NavLink>
        <NavLink to="/ctv/khach-hen">
          <CalendarOutlined /> Khách hẹn xem
        </NavLink>
      </nav>
      <Layout.Content
        className={isMobile ? 'full-width' : undefined}
        style={{ padding: '10px 12px 24px', maxWidth: 640, width: '100%', margin: '0 auto' }}
      >
        <Outlet />
      </Layout.Content>
    </Layout>
  )
}
