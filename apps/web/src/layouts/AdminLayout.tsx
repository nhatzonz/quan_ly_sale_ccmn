import { useState } from 'react'
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  CalendarOutlined,
  DashboardOutlined,
  FileExcelOutlined,
  GiftOutlined,
  HistoryOutlined,
  HomeOutlined,
  KeyOutlined,
  LogoutOutlined,
  UserOutlined,
  SettingOutlined,
  TeamOutlined,
  TrophyOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import { Avatar, Button, Drawer, Layout, Menu } from 'antd'
import { Outlet, useLocation, useNavigate, useNavigation } from 'react-router'
import { useLogout, useMe } from '../api/hooks'
import { BRAND, Logo } from '../components/Logo'
import { useIsMobile } from '../utils/responsive'
import { HeaderSlotContext } from './HeaderSlot'
import { UserMenu } from './UserMenu'

const MENU = [
  { key: '/admin/phong', icon: <HomeOutlined />, label: 'Phòng', short: 'Phòng' },
  { key: '/admin/khach-hen', icon: <CalendarOutlined />, label: 'Khách hẹn xem', short: 'Khách hẹn' },
  { key: '/admin/tong-quan', icon: <DashboardOutlined />, label: 'Tổng quan', short: 'Tổng quan' },
  { key: '/admin/thanh-toan', icon: <WalletOutlined />, label: 'Trả tiền CTV', short: 'Trả tiền' },
  { key: '/admin/thuong-ctv', icon: <GiftOutlined />, label: 'Thưởng CTV', short: 'Thưởng CTV' },
  { key: '/admin/thuong-cong-ty', icon: <TrophyOutlined />, label: 'Thưởng công ty', short: 'Thưởng cty' },
  { key: '/admin/lich-su', icon: <HistoryOutlined />, label: 'Lịch sử tiền', short: 'Lịch sử' },
  { key: '/admin/ctv', icon: <TeamOutlined />, label: 'Cộng tác viên', short: 'CTV' },
  { key: '/admin/nhap-excel', icon: <FileExcelOutlined />, label: 'Nhập Excel cũ', short: 'Nhập Excel' },
  { key: '/admin/cai-dat', icon: <SettingOutlined />, label: 'Cài đặt', short: 'Cài đặt' },
]

/** 4 mục chính nằm trên thanh dưới cùng của điện thoại theo đúng thứ tự này, còn lại vào mục "Thêm" */
const BOTTOM_KEYS = ['/admin/phong', '/admin/tong-quan', '/admin/khach-hen', '/admin/ctv']

/** Trang xem thông tin: trên điện thoại các khối nội dung chạm hai mép màn hình. Trang nhập liệu giữ dạng thẻ */
const FULL_WIDTH_PAGES = [
  '/admin/phong',
  '/admin/khach-hen',
  '/admin/tong-quan',
  '/admin/tong-quan/cong-ty',
  '/admin/tong-quan/tra-ctv',
  '/admin/thanh-toan',
  '/admin/thuong-ctv',
  '/admin/thuong-cong-ty',
  '/admin/lich-su',
  '/admin/ctv',
]

/** Mục menu ứng với đường dẫn: khớp dài nhất */
function selectedMenu(pathname: string): string | undefined {
  return MENU.filter((m) => pathname.startsWith(m.key)).sort((a, b) => b.key.length - a.key.length)[0]?.key
}

/** Thanh điều hướng dưới cùng cho điện thoại: bấm một chạm bằng ngón cái */
function BottomNav({ selected }: { selected?: string }) {
  const navigate = useNavigate()
  const { data: me } = useMe()
  const logout = useLogout()
  const [more, setMore] = useState(false)
  const inMore = !!selected && !BOTTOM_KEYS.includes(selected)

  const items = [
    ...BOTTOM_KEYS.map((key) => MENU.find((m) => m.key === key)!).map((m) => ({
      ...m,
      active: m.key === selected,
      onClick: () => navigate(m.key),
    })),
    { key: 'more', icon: <AppstoreOutlined />, short: 'Thêm', active: inMore || more, onClick: () => setMore(true) },
  ]

  return (
    <>
      <nav className="bottom-nav">
        {items.map((it) => (
          <button key={it.key} type="button" className={it.active ? 'active' : ''} onClick={it.onClick}>
            <span className="bottom-nav-icon">{it.icon}</span>
            <span>{it.short}</span>
          </button>
        ))}
      </nav>
      <Drawer
        open={more}
        onClose={() => setMore(false)}
        placement="bottom"
        size="auto"
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Avatar size="small" icon={<UserOutlined />} style={{ background: BRAND.green }} />
            {me?.displayName}
          </span>
        }
        styles={{ body: { padding: 8 } }}
      >
        <Menu
          mode="inline"
          selectedKeys={selected ? [selected] : []}
          style={{ border: 'none' }}
          items={[
            ...MENU.filter((m) => !BOTTOM_KEYS.includes(m.key)).map(({ key, icon, label }) => ({ key, icon, label })),
            { type: 'divider' as const },
            { key: 'password', icon: <KeyOutlined />, label: 'Đổi mật khẩu' },
            { key: 'logout', icon: <LogoutOutlined />, label: 'Đăng xuất', danger: true },
          ]}
          onClick={({ key }) => {
            setMore(false)
            if (key === 'password') return navigate('/doi-mat-khau')
            if (key === 'logout')
              return logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })
            navigate(key)
          }}
        />
      </Drawer>
    </>
  )
}

/** Trang con trên điện thoại: header hiện nút quay lại và tiêu đề thay cho logo. null = trang thường */
function subPageTitle(pathname: string): string | null {
  if (pathname === '/admin/phong/them') return 'Thêm phòng'
  if (pathname === '/admin/tong-quan/cong-ty') return 'Chi tiết công ty trả'
  if (pathname === '/admin/tong-quan/tra-ctv') return 'Báo cáo trả CTV'
  if (pathname === '/admin/thuong-ctv') return 'Thưởng CTV'
  if (pathname === '/admin/thuong-cong-ty') return 'Thưởng công ty'
  if (pathname === '/admin/lich-su') return 'Lịch sử tiền'
  if (pathname === '/admin/ctv/them') return 'Thêm CTV'
  if (/^\/admin\/ctv\/\d+$/.test(pathname)) return 'Sửa CTV'
  const m = /^\/admin\/phong\/(\d+)$/.exec(pathname)
  return m ? `Sửa phòng #${m[1]}` : null
}

/**
 * Khung trang admin.
 * Máy tính: menu trái. Điện thoại: thanh trên gọn và thanh điều hướng dưới cùng.
 */
export function AdminLayout() {
  const isMobile = useIsMobile()
  const location = useLocation()
  const navigate = useNavigate()
  const selected = selectedMenu(location.pathname)
  const loadingPage = useNavigation().state === 'loading'
  const contentStyle = { opacity: loadingPage ? 0.6 : 1, transition: 'opacity .2s' }

  const subTitle = subPageTitle(location.pathname)
  // Chỗ trên header cho trang con đặt tìm kiếm, bộ lọc (trang Phòng)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)
  const hasToolbar = ['/admin/phong', '/admin/khach-hen', '/admin/tong-quan', '/admin/thanh-toan'].includes(location.pathname)
  // Trang Phòng, Khách hẹn cần chỗ cho ô tìm kiếm nên bỏ logo; trang có thanh công cụ khác chỉ giữ icon logo
  const showLogo = !['/admin/phong', '/admin/khach-hen'].includes(location.pathname)
  /** Quay lại trang trước, không có thì về trang danh sách (giữ tháng đang xem) */
  const goBack = () => {
    if ((window.history.state?.idx ?? 0) > 0) return navigate(-1)
    const month = new URLSearchParams(location.search).get('thang')
    const list = location.pathname.slice(0, location.pathname.lastIndexOf('/'))
    navigate(`${list}${month ? `?thang=${month}` : ''}`)
  }

  if (isMobile) {
    const fullWidth = FULL_WIDTH_PAGES.includes(location.pathname)
    return (
      <Layout style={{ minHeight: '100vh' }}>
        <header className="mobile-header">
          {subTitle ? (
            <div className="mobile-header-sub">
              <Button type="text" icon={<ArrowLeftOutlined />} aria-label="Quay lại" onClick={goBack} />
              <h1>{subTitle}</h1>
            </div>
          ) : (
            showLogo && <Logo size={28} textColor={hasToolbar ? undefined : BRAND.green} />
          )}
          <div ref={setSlot} className="header-slot" />
        </header>
        <Layout.Content className={`mobile-content${fullWidth ? ' full-width' : ''}`} style={contentStyle}>
          <HeaderSlotContext.Provider value={slot}>
            <Outlet />
          </HeaderSlotContext.Provider>
        </Layout.Content>
        <BottomNav selected={selected} />
      </Layout>
    )
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Layout.Sider width={230} trigger={null}>
        <div style={{ padding: '16px 18px' }}>
          <Logo size={38} textColor="#fff" subtitle="Quản lý CTV & hoa hồng" />
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selected ? [selected] : []}
          items={MENU.map(({ key, icon, label }) => ({ key, icon, label }))}
          onClick={({ key }) => navigate(key)}
        />
      </Layout.Sider>
      <Layout>
        <Layout.Header
          style={{
            background: '#fff',
            padding: '0 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            borderBottom: '1px solid #e8ecf1',
            position: 'sticky',
            top: 0,
            zIndex: 30,
          }}
        >
          <div ref={setSlot} className="header-slot" />
          <UserMenu />
        </Layout.Header>
        <Layout.Content style={{ padding: 24, ...contentStyle }}>
          <HeaderSlotContext.Provider value={slot}>
            <Outlet />
          </HeaderSlotContext.Provider>
        </Layout.Content>
      </Layout>
    </Layout>
  )
}
