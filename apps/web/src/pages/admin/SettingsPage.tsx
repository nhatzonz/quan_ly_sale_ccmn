import { useEffect, useState } from 'react'
import { App, Button, Card, Form, Skeleton, Typography } from 'antd'
import { applyBps, formatVND, type SettingsInput, type ViewPolicyDto } from '@ccmn/shared'
import { useSettings, useUpdateSettings } from '../../api/hooks'
import { useDefaultViewPolicy, useSaveDefaultViewPolicy } from '../../api/business'
import { ViewPolicyForm } from '../../components/ViewPolicyForm'
import { formatPercent, PercentInput } from '../../components/PercentInput'
import { applyServerErrors, errorMessage } from '../../utils/form'

/** Cài đặt hệ thống: % trừ mặc định */
export function SettingsPage() {
  const { data: settings, isPending } = useSettings()
  const update = useUpdateSettings()
  const { message } = App.useApp()
  const [form] = Form.useForm<SettingsInput>()
  const deduction = Form.useWatch('defaultDeductionBps', form) ?? settings?.defaultDeductionBps ?? 0

  useEffect(() => {
    if (settings) form.setFieldsValue(settings)
  }, [settings, form])

  /** Lưu cài đặt */
  const onFinish = (values: SettingsInput) => {
    update.mutate(values, {
      onSuccess: () => message.success('Đã lưu cài đặt'),
      onError: (error) => {
        if (!applyServerErrors(form, error)) message.error(errorMessage(error))
      },
    })
  }

  // Ví dụ minh hoạ: phòng 6.200.000, HH gốc 40%
  const exampleRate = 4000
  const ctvRate = Math.max(0, exampleRate - deduction)

  return (
    <>
      <div className="page-header">
        <h1>Cài đặt</h1>
      </div>
      <Card title="Hoa hồng" style={{ maxWidth: 640 }}>
        {isPending ? (
          <Skeleton active />
        ) : (
          <Form<SettingsInput> form={form} layout="vertical" onFinish={onFinish}>
            <Form.Item
              name="defaultDeductionBps"
              label="% trừ mặc định"
              rules={[{ required: true, message: 'Nhập % trừ mặc định' }]}
              extra="Áp dụng cho CTV không đặt % trừ riêng. Chỉ ảnh hưởng phòng nhập mới, phòng cũ giữ nguyên % đã lưu."
            >
              <PercentInput />
            </Form.Item>
            <Typography.Paragraph type="secondary" style={{ background: '#f6f8fb', padding: 12, borderRadius: 8 }}>
              Ví dụ phòng 6.200.000, HH gốc 40%, trừ {formatPercent(deduction)}: CTV nhận {formatPercent(ctvRate)} ={' '}
              <b>{formatVND(applyBps(6_200_000, ctvRate))}</b>, bạn giữ lại{' '}
              <b>{formatVND(applyBps(6_200_000, exampleRate) - applyBps(6_200_000, ctvRate))}</b>.
            </Typography.Paragraph>
            <Button type="primary" htmlType="submit" loading={update.isPending}>
              Lưu
            </Button>
          </Form>
        )}
      </Card>
      <DefaultViewPolicyCard />
    </>
  )
}

/** Quyền xem mặc định cho mọi CTV (CTV có quyền riêng thì không bị ảnh hưởng) */
function DefaultViewPolicyCard() {
  const { data, isPending } = useDefaultViewPolicy()
  const save = useSaveDefaultViewPolicy()
  const { message } = App.useApp()
  const [policy, setPolicy] = useState<ViewPolicyDto | null>(null)

  useEffect(() => {
    if (data) setPolicy(data)
  }, [data])

  return (
    <Card
      title="CTV được xem gì (mặc định)"
      style={{ maxWidth: 640, marginTop: 16 }}
    >
      {isPending || !policy ? (
        <Skeleton active />
      ) : (
        <>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: -4 }}>
            Áp dụng cho mọi CTV. Muốn đặt riêng cho một CTV: trang Cộng tác viên, menu ⋮, "Quyền xem của CTV".
          </Typography.Paragraph>
          <ViewPolicyForm value={policy} onChange={setPolicy} />
          <Button
            type="primary"
            style={{ marginTop: 16 }}
            loading={save.isPending}
            onClick={() =>
              save.mutate(policy, {
                onSuccess: () => message.success('Đã lưu quyền xem mặc định'),
                onError: (e) => message.error(errorMessage(e)),
              })
            }
          >
            Lưu quyền xem
          </Button>
        </>
      )}
    </Card>
  )
}
