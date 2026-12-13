import { useState } from 'react'
import { App, Button, Form, Input, Modal } from 'antd'
import dayjs from 'dayjs'
import { formatMonthVN, formatVND, type CompanyBonusDto } from '@ccmn/shared'
import { useDeleteCompanyBonus, useSaveCompanyBonus } from '../api/business'
import { applyServerErrors, errorMessage } from '../utils/form'
import { BonusFields, type BonusFieldValues } from './BonusFields'

interface FormValues extends BonusFieldValues {
  note: string
}

interface Props {
  /** Khoản đang sửa. null = thêm mới */
  bonus: CompanyBonusDto | null
  /** Tháng điền sẵn khi thêm mới */
  month: string
  onClose: () => void
}

/** Thêm / sửa một khoản công ty thưởng chủ nhóm. Nơi gọi chỉ hiện component này khi cần mở */
export function CompanyBonusModal({ bonus, month, onClose }: Props) {
  const { message, modal } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const save = useSaveCompanyBonus()
  const remove = useDeleteCompanyBonus()
  const [open, setOpen] = useState(true)
  const close = () => setOpen(false)

  const submit = (v: FormValues) =>
    save.mutate(
      {
        id: bonus?.id,
        input: {
          month: v.month,
          amount: v.amount,
          note: v.note || null,
          receivedAt: v.done === 'yes' ? v.date.format('YYYY-MM-DD') : null,
        },
      },
      {
        onSuccess: (b) => {
          message.success(bonus ? 'Đã lưu' : `Đã thêm thưởng công ty ${formatVND(b.amount)} đ`)
          close()
        },
        onError: (e) => {
          if (!applyServerErrors(form, e)) message.error(errorMessage(e))
        },
      },
    )

  const confirmRemove = () =>
    modal.confirm({
      title: 'Xoá khoản thưởng này?',
      content: `Thưởng công ty ${formatVND(bonus!.amount)} đ · ${formatMonthVN(bonus!.month)}`,
      okText: 'Xoá',
      okButtonProps: { danger: true },
      cancelText: 'Đóng',
      onOk: () =>
        remove.mutateAsync(bonus!.id).then(
          () => {
            message.success('Đã xoá khoản thưởng')
            close()
          },
          (e) => message.error(errorMessage(e)),
        ),
    })

  return (
    <Modal
      open={open}
      title={bonus ? 'Thưởng công ty' : 'Thêm thưởng công ty'}
      onCancel={close}
      afterClose={onClose}
      width={440}
      footer={
        <div style={{ display: 'flex', gap: 8 }}>
          {bonus && (
            <Button danger onClick={confirmRemove}>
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
        initialValues={{
          month: bonus?.month ?? month,
          amount: bonus?.amount,
          done: bonus?.receivedAt ? 'yes' : 'no',
          date: dayjs(bonus?.receivedAt ?? undefined),
          note: bonus?.note ?? '',
        }}
      >
        <BonusFields
          monthHint="Cộng vào lãi của tháng này, dù nhận vào tháng khác"
          doneLabels={['Chưa nhận', 'Đã nhận']}
          dateLabel="Ngày nhận"
        />
        <Form.Item name="note" label="Ghi chú" extra="Chỉ bạn thấy, CTV không thấy khoản này" style={{ marginBottom: 8 }}>
          <Input.TextArea
            autoSize={{ minRows: 2, maxRows: 5 }}
            maxLength={500}
            placeholder="Ví dụ: Thưởng đạt 16 phòng tháng 11"
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
