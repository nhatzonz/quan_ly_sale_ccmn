import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Form, Input, Typography } from 'antd'
import { Navigate, useLocation, useNavigate } from 'react-router'
import type { LoginInput } from '@ccmn/shared'
import { useLogin, useMe } from '../api/hooks'
import { FullPageSpin } from '../auth/guards'
import { BRAND, Logo } from '../components/Logo'
import { errorMessage } from '../utils/form'

/** Trang đăng nhập dùng chung cho admin và CTV */
export function LoginPage() {
  const { data: me, isPending } = useMe()
  const login = useLogin()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from

  if (isPending) return <FullPageSpin />
  if (me && !login.isPending) return <Navigate to="/" replace />

  /** Gửi đăng nhập, xong thì quay về trang đang mở dở */
  const onFinish = (values: LoginInput) => {
    login.mutate(values, { onSuccess: () => navigate(from ?? '/', { replace: true }) })
  }

  return (
    <div className="auth-page">
      <Card className="auth-card">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <Logo size={56} textColor={BRAND.green} subtitle="Quản lý CTV & hoa hồng phòng" />
        </div>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          Đăng nhập
        </Typography.Title>
        {login.isError && <Alert type="error" showIcon title={errorMessage(login.error)} style={{ marginBottom: 16 }} />}
        <Form<LoginInput> layout="vertical" size="large" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="username" rules={[{ required: true, message: 'Nhập tên đăng nhập' }]}>
            <Input prefix={<UserOutlined />} placeholder="Tên đăng nhập" autoComplete="username" autoFocus autoCapitalize="none" />
          </Form.Item>
          <Form.Item name="password" rules={[{ required: true, message: 'Nhập mật khẩu' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="Mật khẩu" autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={login.isPending}>
            Đăng nhập
          </Button>
        </Form>
        <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0, fontSize: 13 }}>
          Quên mật khẩu? Nhắn admin để được cấp lại.
        </Typography.Paragraph>
      </Card>
    </div>
  )
}
