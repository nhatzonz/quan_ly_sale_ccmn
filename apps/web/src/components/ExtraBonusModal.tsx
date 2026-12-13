import { useState } from 'react'
import { App, Alert, Button, Form, Input, Modal, Select } from 'antd'
import dayjs from 'dayjs'
import { Link } from 'react-router'
import { formatMonthVN, formatVND, type ExtraBonusDto } from '@ccmn/shared'
import { useDeleteExtraBonus, useSaveExtraBonus } from '../api/business'
import { useCtvs } from '../api/hooks'
import { applyServerErrors, errorMessage } from '../utils/form'
import { BonusFields, type BonusFieldValues } from './BonusFields'

interface FormValues extends BonusFieldValues {
  ctvId: number
  note: string
}

interface Props {
  /** Khoản đang sửa. null = thêm mới */
  bonus: ExtraBonusDto | null
  /** Điền sẵn khi thêm mới */
  ctvId?: number
  month: string
  onClose: () => void
}

/**
 * Thêm / sửa một khoản thưởng ngoài. Nơi gọi chỉ hiện component này khi cần mở.
 * Khoản đã chuyển bị khoá tiền (giống phòng đã trả), chỉ sửa được ghi chú.
 */
export function ExtraBonusModal({ bonus, ctvId, month, onClose }: Props) {
  const { message, modal } = App.useApp()
  const [form] = Form.useForm<FormValues>()
  const { data: ctvs } = useCtvs()
  const save = useSaveExtraBonus()
  const remove = useDeleteExtraBonus()
  const [open, setOpen] = useState(true)
  const locked = !!bonus?.paidAt
  const close = () => setOpen(false)

  const submit = (v: FormValues) =>
    save.mutate(
      {
        id: bonus?.id,
        input: {
          ctvId: v.ctvId,
          month: v.month,
          amount: v.amount,
          note: v.note || null,
          paidAt: v.done === 'yes' ? v.date.format('YYYY-MM-DD') : null,
        },
      },
      {
        onSuccess: (b) => {
          message.success(bonus ? 'Đã lưu' : `Đã thêm thưởng ${formatVND(b.amount)} đ cho ${b.ctvName}`)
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
      content: `${bonus!.ctvName} · ${formatVND(bonus!.amount)} đ · ${formatMonthVN(bonus!.month)}`,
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
      title={bonus ? `Thưởng ngoài của ${bonus.ctvName}` : 'Thêm thưởng ngoài'}
      onCancel={close}
      afterClose={onClose}
      width={440}
      footer={
        <div style={{ display: 'flex', gap: 8 }}>
          {bonus && !locked && (
            <Button danger onClick={confirmRemove}>
              Xoá
            </Button>
          )}
          <span style={{ flex: 1 }} />
          <Button onClick={close}>Đóng</Button>
          <Button type="primary" loading={save.isPending} onClick={() => form.submit()}>
            {locked ? 'Lưu ghi chú' : 'Lưu'}
          </Button>
        </div>
      }
    >
      {locked && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          title={
            <>
              Đã chuyển {dayjs(bonus.paidAt).format('DD/MM/YYYY')} nên số tiền bị khoá. Muốn sửa thì huỷ lần trả ở{' '}
              <Link to={`/admin/thanh-toan?thang=${bonus.paidAt!.slice(0, 7)}`}>Trả tiền CTV</Link>.
            </>
          }
        />
      )}
      <Form<FormValues>
        form={form}
        layout="vertical"
        onFinish={submit}
        initialValues={{
          ctvId: bonus?.ctvId ?? ctvId,
          month: bonus?.month ?? month,
          amount: bonus?.amount,
          done: locked ? 'yes' : 'no',
          date: dayjs(bonus?.paidAt ?? undefined),
          note: bonus?.note ?? '',
        }}
      >
        {/* Đang sửa thì tên CTV đã có trên tiêu đề, không đổi được */}
        <Form.Item name="ctvId" label="CTV" hidden={!!bonus} rules={[{ required: true, message: 'Chọn CTV' }]}>
          <Select
            placeholder="Chọn CTV"
            showSearch={{ optionFilterProp: 'label' }}
            options={ctvs?.filter((c) => !c.isOwner).map((c) => ({ value: c.id, label: c.name }))}
          />
        </Form.Item>
        {!locked && (
          <BonusFields
            monthHint="Trừ vào lãi của tháng này, dù chuyển vào tháng khác"
            doneLabels={['Chưa chuyển', 'Đã chuyển']}
            dateLabel="Ngày chuyển"
          />
        )}
        <Form.Item name="note" label="Ghi chú" extra="CTV sẽ đọc được ghi chú này" style={{ marginBottom: 8 }}>
          <Input.TextArea
            autoSize={{ minRows: 2, maxRows: 5 }}
            maxLength={500}
            placeholder="Ví dụ: Thưởng hiệu suất 10 phòng KPI tháng 11"
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
