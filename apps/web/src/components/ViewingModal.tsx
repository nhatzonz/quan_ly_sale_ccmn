import { useState } from 'react'
import { App, Button, Form, Input, Modal } from 'antd'
import dayjs from 'dayjs'
import { guessViewingDate, type ViewingDto } from '@ccmn/shared'
import { useSaveViewing } from '../api/viewings'
import { applyServerErrors, errorMessage } from '../utils/form'
import { useIsMobile } from '../utils/responsive'
import { PasteButton } from './PasteButton'

interface FormValues {
  rawMessage: string
  note: string
}

interface Props {
  /** Lịch hẹn đang sửa. null = thêm mới */
  viewing: ViewingDto | null
  /** Hỏi rồi xoá lịch hẹn đang sửa */
  onDelete: (viewing: ViewingDto) => void
  onClose: () => void
}

/** Thêm / sửa khách hẹn xem: chỉ tin nhắn và ghi chú. Nơi gọi chỉ hiện component này khi cần mở */
export function ViewingModal({ viewing, onDelete, onClose }: Props) {
  const { message } = App.useApp()
  const isMobile = useIsMobile()
  const [form] = Form.useForm<FormValues>()
  const save = useSaveViewing()
  const [open, setOpen] = useState(true)
  const close = () => setOpen(false)

  const text = Form.useWatch('rawMessage', form)?.trim()
  // Cùng quy tắc với server: chưa đổi tin nhắn thì giữ ngày cũ
  const date = text && (viewing && text === viewing.rawMessage ? viewing.viewDate : guessViewingDate(text))

  const submit = (v: FormValues) =>
    save.mutate(
      { id: viewing?.id, input: { rawMessage: v.rawMessage, note: v.note || null } },
      {
        onSuccess: () => {
          message.success(viewing ? 'Đã lưu' : 'Đã thêm khách hẹn')
          close()
        },
        onError: (e) => {
          if (!applyServerErrors(form, e)) message.error(errorMessage(e))
        },
      },
    )

  return (
    <Modal
      open={open}
      title={viewing ? 'Khách hẹn xem' : 'Thêm khách hẹn xem'}
      onCancel={close}
      afterClose={onClose}
      width={520}
      footer={
        <div style={{ display: 'flex', gap: 8 }}>
          {viewing && (
            <Button danger onClick={() => onDelete(viewing)}>
              Xoá
            </Button>
          )}
          <span style={{ flex: 1 }} />
          <Button onClick={close}>Đóng</Button>
          <Button type="primary" loading={save.isPending} onClick={() => form.submit()}>
            Lưu
          </Button>
        </div>
      }
    >
      <Form<FormValues>
        form={form}
        layout="vertical"
        onFinish={submit}
        initialValues={{ rawMessage: viewing?.rawMessage ?? '', note: viewing?.note ?? '' }}
      >
        <div className="field-head">
          <span>Tin nhắn</span>
          {!viewing && <PasteButton onPaste={(t) => form.setFieldValue('rawMessage', t)} />}
        </div>
        <Form.Item
          name="rawMessage"
          rules={[{ required: true, whitespace: true, message: 'Dán tin nhắn vào đây' }]}
          extra={date && `Xếp vào ngày ${dayjs(date).format('DD/MM/YYYY')}`}
        >
          <Input.TextArea
            autoSize={{ minRows: 5, maxRows: 12 }}
            maxLength={5000}
            autoFocus={!viewing && !isMobile}
            placeholder="Dán tin nhắn form phòng vào đây"
          />
        </Form.Item>
        <Form.Item name="note" label="Ghi chú" extra="Chỉ mình bạn thấy" style={{ marginBottom: 8 }}>
          <Input.TextArea
            autoSize={{ minRows: 2, maxRows: 5 }}
            maxLength={2000}
            placeholder="Ví dụ: Gọi trước 30 phút, khách đi 2 người"
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
