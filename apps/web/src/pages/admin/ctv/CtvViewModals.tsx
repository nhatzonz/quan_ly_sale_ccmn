import { useEffect, useState } from 'react'
import { Alert, App, Button, Modal, Radio, Skeleton, Space, Typography } from 'antd'
import type { CtvDto, ViewPolicyDto } from '@ccmn/shared'
import { useCtvViewPolicy, usePortalPreview, useSaveCtvViewPolicy } from '../../../api/business'
import { MonthPicker } from '../../../components/MonthPicker'
import { PortalView } from '../../../components/PortalView'
import { ViewPolicyForm } from '../../../components/ViewPolicyForm'
import { currentMonth } from '@ccmn/shared'
import { errorMessage } from '../../../utils/form'
import { getSavedMonth } from '../../../utils/savedMonth'

/** Quyền xem riêng của một CTV: dùng mặc định hoặc đặt riêng */
export function CtvViewPolicyModal({ ctv, onClose }: { ctv: CtvDto | null; onClose: () => void }) {
  const { message } = App.useApp()
  const { data, isPending } = useCtvViewPolicy(ctv?.id ?? null)
  const save = useSaveCtvViewPolicy()
  const [custom, setCustom] = useState(false)
  const [policy, setPolicy] = useState<ViewPolicyDto | null>(null)

  useEffect(() => {
    if (data) {
      setCustom(data.custom)
      setPolicy(data.policy)
    }
  }, [data])

  /** Lưu: quyền riêng, hoặc gỡ quyền riêng để dùng mặc định */
  const onSave = () => {
    if (!ctv || !policy) return
    save.mutate(
      { ctvId: ctv.id, input: custom ? policy : null },
      {
        onSuccess: () => {
          message.success('Đã lưu quyền xem')
          onClose()
        },
        onError: (e) => message.error(errorMessage(e)),
      },
    )
  }

  return (
    <Modal
      open={!!ctv}
      onCancel={onClose}
      title={`Quyền xem của ${ctv?.name ?? ''}`}
      width={640}
      destroyOnHidden
      okText="Lưu"
      cancelText="Huỷ"
      onOk={onSave}
      confirmLoading={save.isPending}
    >
      {isPending || !policy ? (
        <Skeleton active />
      ) : (
        <Space orientation="vertical" size={16} style={{ width: '100%' }}>
          <Radio.Group value={custom} onChange={(e) => setCustom(e.target.value)}>
            <Radio value={false}>Dùng quyền mặc định</Radio>
            <Radio value={true}>Đặt quyền riêng cho CTV này</Radio>
          </Radio.Group>
          {!custom && (
            <Typography.Text type="secondary">
              Đang theo quyền mặc định (sửa trong Cài đặt). Bên dưới là quyền hiện tại.
            </Typography.Text>
          )}
          <ViewPolicyForm value={policy} onChange={setPolicy} disabled={!custom} />
          {!ctv?.account && (
            <Alert type="info" showIcon title="CTV này chưa có tài khoản đăng nhập. Quyền sẽ áp dụng khi cấp tài khoản." />
          )}
        </Space>
      )}
    </Modal>
  )
}

/** Admin xem đúng màn hình CTV đang thấy */
export function CtvPreviewModal({ ctv, onClose }: { ctv: CtvDto | null; onClose: () => void }) {
  const [month, setMonth] = useState(() => getSavedMonth() ?? currentMonth())
  const { data, isPending, error } = usePortalPreview(ctv?.id ?? null, month)

  return (
    <Modal
      open={!!ctv}
      onCancel={onClose}
      title={`Xem như ${ctv?.name ?? ''}`}
      width={520}
      destroyOnHidden
      footer={<Button onClick={onClose}>Đóng</Button>}
      styles={{ body: { background: '#f3f5f8', padding: 12, borderRadius: 8 } }}
    >
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <MonthPicker value={month} onChange={setMonth} />
      </div>
      {error ? <Alert type="error" title={errorMessage(error)} /> : <PortalView data={data} loading={isPending} />}
    </Modal>
  )
}
