import { Alert, App, Button, Card, Form, Input, Typography } from 'antd'
import { useNavigate } from 'react-router'
import { PASSWORD_MIN_LENGTH } from '@ccmn/shared'
import { useChangePassword, useMe } from '../api/hooks'
import { BRAND, Logo } from '../components/Logo'
import { applyServerErrors, errorMessage } from '../utils/form'

interface FormValues {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

/** Đổi mật khẩu. Bắt buộc ở lần đăng nhập đầu hoặc sau khi admin đặt lại mật khẩu */
export function ChangePasswordPage() {
  const { data: me } = useMe()
  const change = useChangePassword()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const forced = me?.mustChangePassword

  /** Gửi đổi mật khẩu */
  const onFinish = ({ currentPassword, newPassword }: FormValues) => {
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          message.success('Đã đổi mật khẩu')
          navigate('/', { replace: true })
        },
        onError: (error) => {
          if (!applyServerErrors(form, error)) message.error(errorMessage(error))
        },
      },
    )
  }

  return (
    <div className="auth-page">
      <Card className="auth-card">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <Logo size={48} textColor={BRAND.green} />
        </div>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          Đổi mật khẩu
        </Typography.Title>
        {forced && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            title="Bạn đang dùng mật khẩu tạm"
            description="Đặt mật khẩu mới của riêng bạn để tiếp tục."
          />
        )}
        <Form<FormValues> form={form} layout="vertical" size="large" onFinish={onFinish} requiredMark={false}>
          <Form.Item
            name="currentPassword"
            label={forced ? 'Mật khẩu tạm' : 'Mật khẩu hiện tại'}
            rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}
          >
            <Input.Password autoComplete="current-password" autoFocus />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Nhập mật khẩu mới' },
              { min: PASSWORD_MIN_LENGTH, message: `Tối thiểu ${PASSWORD_MIN_LENGTH} ký tự` },
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Nhập lại mật khẩu mới"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Nhập lại mật khẩu mới' },
              ({ getFieldValue }) => ({
                validator: (_, value) =>
                  !value || value === getFieldValue('newPassword')
                    ? Promise.resolve()
                    : Promise.reject(new Error('Mật khẩu nhập lại không khớp')),
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={change.isPending}>
            Lưu mật khẩu mới
          </Button>
          {!forced && (
            <Button type="link" block style={{ marginTop: 8 }} onClick={() => navigate(-1)}>
              Quay lại
            </Button>
          )}
        </Form>
      </Card>
    </div>
  )
}
