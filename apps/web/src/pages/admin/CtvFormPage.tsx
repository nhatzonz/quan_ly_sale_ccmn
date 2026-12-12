import { useEffect } from 'react'
import { ArrowLeftOutlined, CrownFilled } from '@ant-design/icons'
import { Alert, App, AutoComplete, Button, Card, Col, Form, Input, Row, Skeleton, Switch } from 'antd'
import { useNavigate, useParams } from 'react-router'
import { removeVietnameseAccents, type CtvCreateInput, type CtvDto } from '@ccmn/shared'
import { useCreateCtv, useCtvs, useSettings, useUpdateCtv } from '../../api/hooks'
import { PercentInput } from '../../components/PercentInput'
import { applyServerErrors, errorMessage } from '../../utils/form'
import { useIsMobile } from '../../utils/responsive'

/** Ngân hàng hay dùng, gợi ý khi gõ */
const BANKS = [
  'Vietcombank', 'VietinBank', 'BIDV', 'Agribank', 'Techcombank', 'MB Bank', 'ACB', 'VPBank', 'TPBank',
  'Sacombank', 'VIB', 'HDBank', 'SHB', 'OCB', 'MSB', 'SeABank', 'LPBank', 'Eximbank', 'Nam A Bank',
  'Cake by VPBank', 'Timo',
].map((value) => ({ value }))

/** Trạng thái gửi về trang danh sách sau khi thêm CTV, để hỏi tạo tài khoản */
export interface CtvCreatedState {
  askAccountFor: number
}

/**
 * Trang thêm CTV (/admin/ctv/them) và sửa CTV (/admin/ctv/:id).
 * % trừ để trống = dùng % trừ mặc định trong Cài đặt.
 */
export function CtvFormPage() {
  const { id } = useParams()
  const ctvId = id ? Number(id) : null
  const { data: ctvs, isPending } = useCtvs()
  const ctv = ctvId === null ? null : (ctvs?.find((c) => c.id === ctvId) ?? null)

  if (ctvId !== null && isPending) return <Skeleton active />
  if (ctvId !== null && !ctv) return <Alert type="error" showIcon title="Không tìm thấy CTV" />
  return <CtvForm key={ctvId ?? 'new'} ctv={ctv} />
}

/** Form thêm / sửa CTV */
function CtvForm({ ctv }: { ctv: CtvDto | null }) {
  const [form] = Form.useForm<CtvCreateInput>()
  const { message } = App.useApp()
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const create = useCreateCtv()
  const update = useUpdateCtv()
  const { data: settings } = useSettings()
  const isOwner = Form.useWatch('isOwner', form)
  const saving = create.isPending || update.isPending
  const defaultDeduction = settings ? settings.defaultDeductionBps / 100 : 10

  // Đổ dữ liệu khi mở trang
  useEffect(() => {
    form.setFieldsValue(
      ctv
        ? {
            name: ctv.name,
            phone: ctv.phone,
            bankName: ctv.bankName,
            bankAccount: ctv.bankAccount,
            bankAccountName: ctv.bankAccountName,
            deductionBps: ctv.deductionBps,
            isOwner: ctv.isOwner,
            note: ctv.note,
          }
        : { isOwner: false, deductionBps: null },
    )
  }, [ctv, form])

  /** Quay lại danh sách CTV */
  const back = () => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/admin/ctv'))

  /** Lưu CTV */
  const onFinish = (values: CtvCreateInput) => {
    const input: CtvCreateInput = { ...values, deductionBps: values.isOwner ? null : (values.deductionBps ?? null) }
    const onError = (error: unknown) => {
      if (!applyServerErrors(form, error)) message.error(errorMessage(error))
    }
    if (ctv) {
      update.mutate(
        { id: ctv.id, input },
        {
          onError,
          onSuccess: () => {
            message.success('Đã lưu CTV')
            back()
          },
        },
      )
      return
    }
    create.mutate(input, {
      onError,
      onSuccess: (created) => {
        message.success(`Đã thêm CTV ${created.name}`)
        const state: CtvCreatedState | undefined = created.isOwner ? undefined : { askAccountFor: created.id }
        navigate('/admin/ctv', { replace: true, state })
      },
    })
  }

  return (
    <div className="deal-page">
      <div className="deal-page-head">
        <Button type="text" icon={<ArrowLeftOutlined />} aria-label="Quay lại" onClick={back} />
        <h1>{ctv ? `Sửa CTV: ${ctv.name}` : 'Thêm CTV'}</h1>
      </div>
      <Card styles={{ body: { padding: isMobile ? 12 : 20 } }}>
        <Form<CtvCreateInput> form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Row gutter={10}>
            <Col span={12}>
              <Form.Item name="name" label="Tên CTV" rules={[{ required: true, whitespace: true, message: 'Nhập tên' }]}>
                <Input autoFocus={!isMobile} placeholder="Sinh" maxLength={100} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label="Số điện thoại">
                <Input inputMode="tel" placeholder="09xxxxxxxx" maxLength={20} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="bankName" label="Ngân hàng">
                <AutoComplete
                  options={BANKS}
                  placeholder="Gõ để chọn"
                  filterOption={(input, option) =>
                    removeVietnameseAccents(option?.value ?? '')
                      .toLowerCase()
                      .includes(removeVietnameseAccents(input).toLowerCase())
                  }
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="bankAccount" label="Số tài khoản">
                <Input inputMode="numeric" maxLength={50} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                name="bankAccountName"
                label="Tên chủ tài khoản"
                normalize={(v: string) => removeVietnameseAccents(v ?? '').toUpperCase()}
              >
                <Input placeholder="NGUYEN VAN A" maxLength={100} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="deductionBps" label="% trừ riêng">
                <PercentInput style={{ width: '100%' }} disabled={isOwner} placeholder={`${defaultDeduction} (mặc định)`} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="isOwner"
                label={
                  <span>
                    Chủ nhóm <CrownFilled style={{ color: '#d4a017' }} />
                  </span>
                }
                valuePropName="checked"
                tooltip="Chủ nhóm không nhận hoa hồng CTV. Chỉ một người là chủ nhóm."
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="note" label="Ghi chú" style={{ marginBottom: 0 }}>
            <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={1000} />
          </Form.Item>
        </Form>
      </Card>
      <div className="deal-page-footer">
        {!isMobile && <Button onClick={back}>Huỷ</Button>}
        <Button size={isMobile ? 'large' : 'middle'} type="primary" loading={saving} onClick={() => form.submit()}>
          {ctv ? 'Lưu' : 'Thêm CTV'}
        </Button>
      </div>
    </div>
  )
}
