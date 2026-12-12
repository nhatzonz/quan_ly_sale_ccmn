import { DownOutlined, KeyOutlined, LogoutOutlined, UserOutlined } from '@ant-design/icons'
import { Avatar, Button, Dropdown, Space } from 'antd'
import { useNavigate } from 'react-router'
import { useLogout, useMe } from '../api/hooks'
import { BRAND } from '../components/Logo'

/** Menu người dùng ở góc phải: đổi mật khẩu, đăng xuất. compact = chỉ hiện ảnh đại diện (điện thoại) */
export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { data: me } = useMe()
  const logout = useLogout()
  const navigate = useNavigate()

  return (
    <Dropdown
      trigger={['click']}
      menu={{
        items: [
          { key: 'password', icon: <KeyOutlined />, label: 'Đổi mật khẩu' },
          { type: 'divider' },
          { key: 'logout', icon: <LogoutOutlined />, label: 'Đăng xuất', danger: true },
        ],
        onClick: ({ key }) => {
          if (key === 'password') navigate('/doi-mat-khau')
          if (key === 'logout') logout.mutate(undefined, { onSettled: () => navigate('/login', { replace: true }) })
        },
      }}
    >
      <Button type="text" style={{ height: 'auto', padding: '4px 8px' }} aria-label="Tài khoản">
        <Space>
          <Avatar size="small" icon={<UserOutlined />} style={{ background: BRAND.green }} />
          {!compact && <span>{me?.displayName}</span>}
          <DownOutlined style={{ fontSize: 10 }} />
        </Space>
      </Button>
    </Dropdown>
  )
}
