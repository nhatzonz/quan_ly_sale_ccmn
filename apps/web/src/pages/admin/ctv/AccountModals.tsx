import { useEffect } from 'react'
import { CopyOutlined } from '@ant-design/icons'
import { Alert, App, Button, Descriptions, Form, Input, Modal, Typography } from 'antd'
import { suggestUsername, USERNAME_PATTERN, type AccountCredentialsDto, type CtvDto } from '@ccmn/shared'
import { useCreateAccount } from '../../../api/hooks'
import { APP_NAME } from '../../../components/Logo'
import { applyServerErrors, copyText, errorMessage } from '../../../utils/form'

interface CreateProps {
  ctv: CtvDto | null
  onClose: () => void
  onCreated: (cred: AccountCredentialsDto, ctv: CtvDto) => void
}

/** Hộp thoại tạo tài khoản cho CTV: chỉ cần xác nhận tên đăng nhập gợi ý sẵn */
export function CreateAccountModal({ ctv, onClose, onCreated }: CreateProps) {
  const [form] = Form.useForm<{ username: string }>()
  const create = useCreateAccount()
  const { message } = App.useApp()

  useEffect(() => {
    if (ctv) form.setFieldsValue({ username: suggestUsername(ctv.name) })
  }, [ctv, form])

  /** Tạo tài khoản */
  const onFinish = ({ username }: { username: string }) => {
    if (!ctv) return
    create.mutate(
      { id: ctv.id, input: { username } },
      {
        onSuccess: (cred) => onCreated(cred, ctv),
        onError: (error) => {
          if (!applyServerErrors(form, error)) message.error(errorMessage(error))
        },
      },
    )
  }

  return (
    <Modal
      title={`Tạo tài khoản cho ${ctv?.name ?? ''}`}
      open={!!ctv}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Tạo tài khoản"
      confirmLoading={create.isPending}
      destroyOnHidden
    >
      <Typography.Paragraph type="secondary">
        Hệ thống sẽ tạo mật khẩu tạm. CTV phải đổi mật khẩu ở lần đăng nhập đầu. CTV chỉ xem được phòng và hoa hồng của
        chính mình.
      </Typography.Paragraph>
      <Form form={form} layout="vertical" onFinish={onFinish}>
        <Form.Item
          name="username"
          label="Tên đăng nhập"
          normalize={(v: string) => v?.toLowerCase().trim()}
          rules={[
            { required: true, message: 'Nhập tên đăng nhập' },
            { pattern: USERNAME_PATTERN, message: '3-30 ký tự: chữ thường không dấu, số, dấu chấm, gạch dưới' },
          ]}
        >
          <Input autoFocus autoCapitalize="none" />
        </Form.Item>
      </Form>
    </Modal>
  )
}

/** created: vừa tạo, reset: vừa đặt lại, resend: xem lại mật khẩu tạm để gửi lại */
export type CredentialsKind = 'created' | 'reset' | 'resend'

interface CredentialsProps {
  data: { cred: AccountCredentialsDto; ctv: CtvDto; kind: CredentialsKind } | null
  onClose: () => void
}

/** Hiện tên đăng nhập và mật khẩu tạm, có nút sao chép tin nhắn gửi CTV qua Zalo */
export function CredentialsModal({ data, onClose }: CredentialsProps) {
  const { message } = App.useApp()
  if (!data) return null
  const { cred, ctv, kind } = data
  const text = [
    `Chào ${ctv.name}, đây là tài khoản ${APP_NAME} để xem phòng và hoa hồng của bạn:`,
    `Link: ${window.location.origin}`,
    `Tên đăng nhập: ${cred.username}`,
    `Mật khẩu tạm: ${cred.password}`,
    'Lần đăng nhập đầu bạn sẽ được yêu cầu đổi mật khẩu.',
  ].join('\n')

  /** Sao chép tin nhắn */
  const onCopy = async () => {
    if (await copyText(text)) message.success('Đã sao chép. Dán vào Zalo để gửi cho CTV.')
    else message.error('Không sao chép được, hãy bôi đen và sao chép thủ công')
  }

  return (
    <Modal
      open
      title={
        kind === 'reset'
          ? `Đã đặt lại mật khẩu cho ${ctv.name}`
          : kind === 'created'
            ? `Đã tạo tài khoản cho ${ctv.name}`
            : `Tài khoản của ${ctv.name}`
      }
      onCancel={onClose}
      mask={{ closable: false }}
      footer={[
        <Button key="close" onClick={onClose}>
          Đóng
        </Button>,
        <Button key="copy" type="primary" icon={<CopyOutlined />} onClick={() => void onCopy()}>
          Sao chép tin gửi Zalo
        </Button>,
      ]}
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        title="Xem lại được ở trang Cộng tác viên cho tới khi CTV đổi mật khẩu lần đầu"
      />
      <Descriptions
        column={1}
        bordered
        size="small"
        items={[
          { key: 'u', label: 'Tên đăng nhập', children: <Typography.Text copyable>{cred.username}</Typography.Text> },
          {
            key: 'p',
            label: 'Mật khẩu tạm',
            children: (
              <Typography.Text copyable code style={{ fontSize: 16 }}>
                {cred.password}
              </Typography.Text>
            ),
          },
        ]}
      />
      <Input.TextArea value={text} readOnly autoSize style={{ marginTop: 16, color: '#555' }} />
    </Modal>
  )
}
