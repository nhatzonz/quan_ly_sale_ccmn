import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeftOutlined,
  CheckCircleFilled,
  CheckOutlined,
  CrownFilled,
  DownOutlined,
  SnippetsOutlined,
  UpOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import {
  Alert,
  App,
  AutoComplete,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Tooltip,
  Typography,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import {
  calcCommission,
  DEAL_STATUS_LABEL,
  formatVND,
  HANOI_AREAS,
  parseRoomMessage,
  todayDateOnly,
  type DealCreateInput,
  type DealDto,
  type DealStatus,
  type ParsedRoomMessage,
} from '@ccmn/shared'
import { useCtvs, useSettings } from '../../../api/hooks'
import { useCreateDeal, useCreatePayout, useDuplicateDeals, useUpdateDeal } from '../../../api/business'
import { MoneyInput } from '../../../components/MoneyInput'
import { PercentInput } from '../../../components/PercentInput'
import { STATUS_OPTIONS, StatusTag } from '../../../components/StatusTag'
import { applyServerErrors, errorMessage } from '../../../utils/form'
import { useIsMobile } from '../../../utils/responsive'

const MISSING_LABEL: Record<ParsedRoomMessage['missing'][number], string> = {
  address: 'địa chỉ',
  price: 'giá',
  phone: 'SĐT khách',
  viewDate: 'ngày xem',
  roomCode: 'mã phòng',
}

const AREA_OPTIONS = HANOI_AREAS.map((a) => ({ value: a }))

interface FormValues {
  ctvId?: number
  status: DealStatus
  roomCode?: string | null
  address?: string
  area?: string | null
  price?: number | null
  priceText?: string | null
  customerPhone?: string | null
  customerPhonesExtra?: string | null
  customerName?: string | null
  viewDate?: Dayjs
  viewTimeText?: string | null
  rawMessage?: string | null
  rateBps?: number | null
  /** null = dùng % trừ của CTV hoặc mặc định */
  deductionBps?: number | null
  bonus?: number | null
  received: boolean
  commissionReceivedAt?: Dayjs | null
  /** Đã chuyển tiền cho CTV: khi lưu sẽ tạo một đợt trả CTV cho riêng phòng này */
  transferred?: boolean
  transferredAt?: Dayjs | null
  note?: string | null
}

interface Props {
  /** Phòng đang sửa. null = thêm mới */
  deal: DealDto | null
  /** CTV chọn sẵn khi thêm mới (đang lọc theo CTV) */
  defaultCtvId?: number
  onClose: () => void
}

interface StatusPickerProps {
  value?: DealStatus
  onChange?: (v: DealStatus) => void
  options: Array<{ value: DealStatus; label: string; disabled: boolean }>
}

/** Giải thích ngắn từng trạng thái trong hộp chọn */
const STATUS_HINT: Record<DealStatus, string> = {
  CHO_CHOT: 'CTV đã gửi form, khách chưa quyết',
  DA_CHOT: 'Khách đã cọc, bắt đầu tính hoa hồng',
  KHONG_CHOT: 'Khách không lấy phòng',
  BO_COC: 'Khách huỷ sau khi cọc, không tính tiền',
}

/** Ô trạng thái: hiện trạng thái đang chọn, bấm vào mở hộp chọn */
function StatusPicker({ value, onChange, options }: StatusPickerProps) {
  const [open, setOpen] = useState(false)
  const locked = options.every((o) => o.disabled || o.value === value)
  return (
    <>
      <button type="button" className="status-field" disabled={locked} onClick={() => setOpen(true)}>
        {value ? <StatusTag status={value} /> : <span>Chọn trạng thái</span>}
        {!locked && (
          <span className="status-field-action">
            Đổi <DownOutlined />
          </span>
        )}
      </button>
      <Modal open={open} onCancel={() => setOpen(false)} footer={null} title="Khách chốt chưa?" width={420} centered>
        <div className="status-options">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              className={`status-option${o.value === value ? ' is-active' : ''}`}
              disabled={o.disabled}
              onClick={() => {
                onChange?.(o.value)
                setOpen(false)
              }}
            >
              <StatusTag status={o.value} />
              <span className="status-option-hint">{STATUS_HINT[o.value]}</span>
              {o.value === value && <CheckOutlined className="status-option-check" />}
            </button>
          ))}
        </div>
      </Modal>
    </>
  )
}

/** Các trường tiền bị khoá khi phòng đã trả tiền cho CTV */
const LOCKED_WHEN_PAID = ['ctvId', 'status', 'price', 'rateBps', 'deductionBps', 'bonus'] as const

/**
 * Form thêm / sửa phòng, hiện trong trang riêng (DealFormPage).
 * Dán tin nhắn CTV gửi là tự điền các ô; số tiền tính ngay bằng đúng hàm server dùng khi lưu.
 */
export function DealForm({ deal, defaultCtvId, onClose }: Props) {
  const [form] = Form.useForm<FormValues>()
  const { message, modal } = App.useApp()
  const { data: ctvs = [] } = useCtvs()
  const { data: settings } = useSettings(true)
  const create = useCreateDeal()
  const update = useUpdateDeal()
  const createPayout = useCreatePayout()
  const saving = create.isPending || update.isPending || createPayout.isPending
  const [parsed, setParsed] = useState<ParsedRoomMessage | null>(null)
  /** Mở khối thông tin phòng để sửa tay. Mặc định thu gọn vì các ô được điền từ tin nhắn */
  const [roomOpen, setRoomOpen] = useState(false)
  const addMoreRef = useRef(false)
  const paid = !!deal?.payout
  const isMobile = useIsMobile()
  // Đọc bộ nhớ tạm chỉ chạy trên HTTPS hoặc localhost
  const canReadClipboard = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText && window.isSecureContext

  const values = Form.useWatch([], form) as FormValues | undefined
  const ctv = ctvs.find((c) => c.id === values?.ctvId) ?? null
  const defaultDeduction = ctv?.deductionBps ?? settings?.defaultDeductionBps ?? 1000
  const deduction = values?.deductionBps ?? defaultDeduction
  const duplicates = useDuplicateDeals(values?.customerPhone, deal?.id)

  // Đổ dữ liệu vào form khi mở trang hoặc khi tải xong phòng cần sửa
  useEffect(() => {
    form.resetFields()
    setParsed(null)
    setRoomOpen(false)
    if (deal) {
      form.setFieldsValue({
        ...deal,
        viewDate: dayjs(deal.viewDate),
        received: !!deal.commissionReceivedAt,
        transferred: !!deal.payout,
        transferredAt: deal.payout ? dayjs(deal.payout.paidAt) : null,
        commissionReceivedAt: deal.commissionReceivedAt ? dayjs(deal.commissionReceivedAt) : null,
      })
    } else {
      form.setFieldsValue({
        status: 'CHO_CHOT',
        ctvId: defaultCtvId,
        viewDate: dayjs(todayDateOnly()),
        received: false,
        transferred: false,
        deductionBps: null,
      })
    }
  }, [deal, defaultCtvId, form])

  /** Tính tiền ngay khi nhập */
  const result = (() => {
    if (!values?.price || values.rateBps == null) return null
    return calcCommission({
      price: values.price,
      rateBps: values.rateBps,
      deductionBps: deduction,
      bonus: values.bonus ?? 0,
      status: 'DA_CHOT',
      isOwner: deal ? deal.isOwnerSnapshot : (ctv?.isOwner ?? false),
    })
  })()

  /** Tóm tắt thông tin phòng khi khối phòng đang thu gọn, theo mẫu form CTV gửi */
  const roomSummary = [
    values?.roomCode && `MÃ PHÒNG: ${values.roomCode}`,
    values?.address &&
      `Địa chỉ: ${values.address}${values.area && !values.address.includes(values.area) ? ` - ${values.area}` : ''}`,
    values?.price && `Giá: ${formatVND(values.price)}`,
    (values?.customerPhone || values?.customerName) &&
      `Sdt khách: ${[[values.customerPhone, values.customerPhonesExtra].filter(Boolean).join(', '), values.customerName].filter(Boolean).join(' / ')}`,
    values?.viewDate &&
      `Thời gian xem: ${[values.viewTimeText, values.viewDate.format('DD/MM/YYYY')].filter(Boolean).join(' · ')}`,
  ].filter(Boolean) as string[]

  /** Dán tin nhắn: tách và điền vào các ô */
  const onMessage = (text: string) => {
    if (!text.trim()) {
      setParsed(null)
      return
    }
    const p = parseRoomMessage(text)
    setParsed(p)
    if (p.missing.includes('address') || p.missing.includes('price')) setRoomOpen(true)
    const [phone, ...others] = p.customerPhones
    form.setFieldsValue({
      rawMessage: text,
      ...(p.roomCode && { roomCode: p.roomCode }),
      ...(p.address && { address: p.address }),
      ...(p.area && { area: p.area }),
      ...(p.price !== null && { price: p.price, priceText: p.priceText }),
      ...(phone && { customerPhone: phone }),
      ...(others.length > 0 && { customerPhonesExtra: others.join(', ') }),
      ...(p.customerName && { customerName: p.customerName }),
      ...(p.viewDate && { viewDate: dayjs(p.viewDate) }),
      ...(p.viewTimeText && { viewTimeText: p.viewTimeText }),
    })
  }

  /** Lưu phòng. addMore = giữ form mở để nhập phòng tiếp theo */
  const onFinish = (v: FormValues) => {
    const input: DealCreateInput = {
      ctvId: v.ctvId!,
      status: v.status,
      roomCode: v.roomCode,
      address: v.address ?? '',
      area: v.area,
      price: v.price ?? 0,
      priceText: v.priceText,
      customerPhone: v.customerPhone,
      customerPhonesExtra: v.customerPhonesExtra,
      customerName: v.customerName,
      viewDate: v.viewDate!.format('YYYY-MM-DD'),
      viewTimeText: v.viewTimeText,
      rawMessage: v.rawMessage,
      rateBps: v.rateBps ?? 0,
      deductionBps: v.deductionBps ?? null,
      bonus: v.bonus ?? 0,
      commissionReceivedAt: v.received ? (v.commissionReceivedAt ?? dayjs()).format('YYYY-MM-DD') : null,
      note: v.note,
    }
    const onError = (error: unknown) => {
      if (!applyServerErrors(form, error)) message.error(errorMessage(error))
    }

    /** Sau khi lưu phòng: bật "Đã chuyển tiền CTV" thì ghi nhận đợt trả cho riêng phòng này */
    const recordTransfer = async (saved: DealDto) => {
      if (!v.transferred || saved.payout || saved.status !== 'DA_CHOT' || saved.ctvTotal <= 0) return ''
      try {
        await createPayout.mutateAsync({
          ctvId: saved.ctvId,
          dealIds: [saved.id],
          extraBonusIds: [],
          paidAt: (v.transferredAt ?? dayjs()).format('YYYY-MM-DD'),
          note: null,
        })
        return `, đã ghi nhận chuyển ${formatVND(saved.ctvTotal)} cho CTV`
      } catch (e) {
        message.error(`Đã lưu phòng nhưng chưa ghi nhận chuyển tiền CTV: ${errorMessage(e)}`)
        return null
      }
    }

    if (deal) {
      // Phòng đã trả tiền: không gửi các trường tiền để server không từ chối
      const body: Partial<DealCreateInput> = { ...input }
      if (paid) for (const k of LOCKED_WHEN_PAID) delete body[k]
      update.mutate(
        { id: deal.id, input: body },
        {
          onError,
          onSuccess: async (saved) => {
            const extra = await recordTransfer(saved)
            if (extra !== null) message.success(`Đã lưu phòng${extra}`)
            onClose()
          },
        },
      )
      return
    }

    const addMore = addMoreRef.current
    create.mutate(input, {
      onError,
      onSuccess: async (saved) => {
        const extra = await recordTransfer(saved)
        if (extra !== null) message.success(`Đã thêm phòng${extra}`)
        if (!addMore) return onClose()
        // Giữ CTV, trạng thái, % để nhập phòng tiếp theo cho nhanh
        const keep = form.getFieldsValue(['ctvId', 'status', 'rateBps', 'viewDate'])
        form.resetFields()
        setParsed(null)
        setRoomOpen(false)
        form.setFieldsValue({ ...keep, received: false, transferred: false, deductionBps: null })
        document.getElementById('deal-raw-message')?.focus()
      },
    })
  }

  /** Gửi form, có hỏi lại nếu trùng khách */
  const submit = (addMore: boolean) => {
    addMoreRef.current = addMore
    const dup = duplicates.data ?? []
    if (!deal && dup.length > 0) {
      modal.confirm({
        title: 'Khách này đã có trong danh sách',
        content: `SĐT ${values?.customerPhone} đã có ${dup.length} phòng khác. Vẫn lưu?`,
        okText: 'Vẫn lưu',
        cancelText: 'Xem lại',
        onOk: () => form.submit(),
      })
      return
    }
    form.submit()
  }

  const statusOptions = STATUS_OPTIONS.map((o) => ({
    ...o,
    disabled: paid && o.value !== deal?.status,
  }))

  return (
    <div className="deal-page">
      <div className="deal-page-head">
        <Button type="text" icon={<ArrowLeftOutlined />} aria-label="Quay lại" onClick={onClose} />
        <h1>{deal ? `Sửa phòng #${deal.id}` : 'Thêm phòng'}</h1>
      </div>
      <Card styles={{ body: { padding: isMobile ? 12 : 20 } }}>
        <Form<FormValues>
          form={form}
          layout="vertical"
          onFinish={onFinish}
          onFinishFailed={({ errorFields }) => {
            const roomFields = ['address', 'price', 'viewDate', 'roomCode', 'customerPhone']
            if (errorFields.some((f) => roomFields.includes(String(f.name[0])))) setRoomOpen(true)
          }}
          requiredMark={false}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              submit(false)
            }
          }}
        >
          {paid && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              title="Đã trả CTV nên khoá CTV, trạng thái và tiền. Muốn sửa, huỷ đợt trả ở trang Trả tiền CTV."
            />
          )}

          <div className="field-head">
            <span>Tin nhắn CTV gửi</span>
            {!deal && canReadClipboard && (
              <Tooltip title="Dán tin nhắn vừa sao chép">
                <Button
                  type="text"
                  aria-label="Dán tin nhắn vừa sao chép"
                  icon={<SnippetsOutlined style={{ fontSize: 18, color: '#258255' }} />}
                  onClick={async () => {
                    try {
                      const text = await navigator.clipboard.readText()
                      if (!text.trim()) return message.info('Bộ nhớ tạm đang trống')
                      form.setFieldValue('rawMessage', text)
                      onMessage(text)
                    } catch {
                      message.info('Trình duyệt không cho đọc bộ nhớ tạm, hãy nhấn giữ ô bên dưới rồi chọn Dán')
                    }
                  }}
                />
              </Tooltip>
            )}
          </div>
          <Form.Item name="rawMessage">
            <Input.TextArea
              id="deal-raw-message"
              autoSize={{ minRows: deal ? 3 : 4, maxRows: parsed || deal ? 5 : 12 }}
              placeholder="Dán tin nhắn form phòng vào đây"
              autoFocus={!deal && !isMobile}
              onChange={(e) => onMessage(e.target.value)}
            />
          </Form.Item>
          {parsed && parsed.missing.length > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: -12, marginBottom: 16 }}
              title={`Không đọc được: ${parsed.missing.map((m) => MISSING_LABEL[m]).join(', ')}. Nhập tay bên dưới.`}
            />
          )}

          {/* Phòng: thu gọn thành 1 khối tóm tắt, bấm để mở sửa. Các ô vẫn nằm trong form để kiểm tra khi lưu */}
          <button type="button" className="room-toggle" onClick={() => setRoomOpen((o) => !o)}>
            <div className="room-toggle-head">
              <span>🏆 Thông tin phòng</span>
              <span className="room-toggle-action">
                {roomOpen ? 'Thu gọn' : 'Sửa'} {roomOpen ? <UpOutlined /> : <DownOutlined />}
              </span>
            </div>
            {!roomOpen && (
              <div className="room-toggle-summary">
                {values?.address || values?.price
                  ? roomSummary.map((l) => <div key={l}>{l}</div>)
                  : 'Chưa có, dán tin nhắn hoặc bấm Sửa để nhập tay'}
              </div>
            )}
          </button>
          <div style={{ display: roomOpen ? 'block' : 'none' }}>
            <Row gutter={12}>
              <Col xs={12} sm={8}>
                <Form.Item name="roomCode" label="Mã phòng">
                  <Input placeholder="007A" />
                </Form.Item>
              </Col>
              <Col xs={12} sm={8}>
                <Form.Item name="area" label="Khu vực">
                  <AutoComplete
                    options={AREA_OPTIONS}
                    placeholder="Ba Đình"
                    allowClear
                    showSearch={{
                      filterOption: (input, option) =>
                        (option?.value ?? '').toLowerCase().includes(input.toLowerCase()),
                    }}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={24}>
                <Form.Item
                  name="address"
                  label="Địa chỉ"
                  rules={[{ required: true, whitespace: true, message: 'Nhập địa chỉ' }]}
                >
                  <Input placeholder="Số 39 ngõ 720 Đê La Thành" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  name="price"
                  label="Giá"
                  rules={[{ required: true, message: 'Nhập giá (gõ 6tr2, 6.2 ...)' }]}
                >
                  <MoneyInput smallNumberAsMillion placeholder="6tr2" disabled={paid} />
                </Form.Item>
              </Col>
              <Col xs={12} sm={8}>
                <Form.Item name="customerPhone" label="SĐT khách">
                  <Input inputMode="tel" placeholder="09xx xxx xxx" />
                </Form.Item>
              </Col>
              <Col xs={12} sm={8}>
                <Form.Item name="customerName" label="Tên khách">
                  <Input />
                </Form.Item>
              </Col>
              <Col xs={24} sm={24}>
                <Form.Item name="customerPhonesExtra" label="SĐT khác">
                  <Input placeholder="Ngăn cách bằng dấu phẩy" />
                </Form.Item>
              </Col>
              <Col xs={12} sm={8}>
                <Form.Item name="viewDate" label="Ngày xem" rules={[{ required: true, message: 'Chọn ngày xem' }]}>
                  <DatePicker
                    format="DD/MM/YYYY"
                    style={{ width: '100%' }}
                    allowClear={false}
                    inputReadOnly={isMobile}
                  />
                </Form.Item>
              </Col>
              <Col xs={12} sm={8}>
                <Form.Item name="viewTimeText" label="Giờ xem">
                  <Input placeholder="16h" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <Row gutter={10}>
            <Col span={12}>
              <Form.Item name="ctvId" label="CTV" rules={[{ required: true, message: 'Chọn CTV' }]}>
                <Select
                  showSearch={{ optionFilterProp: 'label' }}
                  placeholder="Chọn CTV"
                  disabled={paid}
                  options={ctvs
                    .filter((c) => c.active || c.id === deal?.ctvId)
                    .map((c) => ({ value: c.id, label: c.name }))}
                  optionRender={(o) => (
                    <span>
                      {o.label}{' '}
                      {ctvs.find((x) => x.id === o.value)?.isOwner && <CrownFilled style={{ color: '#d4a017' }} />}
                    </span>
                  )}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="Khách chốt chưa?" rules={[{ required: true }]}>
                <StatusPicker options={statusOptions} />
              </Form.Item>
            </Col>
          </Row>

          {(duplicates.data?.length ?? 0) > 0 && (
            <Alert
              type="warning"
              showIcon
              icon={<WarningOutlined />}
              style={{ marginBottom: 16 }}
              title="SĐT khách này đã có trong phòng khác"
              description={
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {duplicates.data!.map((d) => (
                    <li key={d.id}>
                      {dayjs(d.viewDate).format('DD/MM/YYYY')} · {d.ctvName} · {d.address} (
                      {DEAL_STATUS_LABEL[d.status]})
                    </li>
                  ))}
                </ul>
              }
            />
          )}

          {/* Sau khi chốt: 2 nút như 2 cột cuối Excel cũ (Đã nhận hoa hồng, Chuyển HH CTV) */}
          {(values?.status === 'DA_CHOT' || values?.received) && (
            <div className="money-toggles">
              <Form.Item name="received" valuePropName="checked" hidden>
                <Checkbox />
              </Form.Item>
              <Form.Item name="transferred" valuePropName="checked" hidden>
                <Checkbox />
              </Form.Item>
              <div className={`money-toggle${values?.received ? ' is-on' : ''}`}>
                <button
                  type="button"
                  className="money-toggle-btn"
                  onClick={() => {
                    const on = !values?.received
                    form.setFieldValue('received', on)
                    if (on && !form.getFieldValue('commissionReceivedAt'))
                      form.setFieldValue('commissionReceivedAt', dayjs())
                  }}
                >
                  {values?.received ? <CheckCircleFilled /> : <span className="money-toggle-dot" />}
                  <span>
                    <span className="money-toggle-label">Đã nhận tiền công ty</span>
                    {result && values?.status === 'DA_CHOT' && (
                      <span className="money-toggle-amount money">{formatVND(result.grossCommission)}</span>
                    )}
                  </span>
                </button>
                {values?.received && (
                  <Form.Item name="commissionReceivedAt" noStyle>
                    <DatePicker
                      format="DD/MM/YYYY"
                      allowClear={false}
                      inputReadOnly={isMobile}
                      style={{ width: '100%', marginTop: 6 }}
                    />
                  </Form.Item>
                )}
              </div>

              {values?.status === 'DA_CHOT' && (paid || !result || result.ctvTotal > 0) && (
                <div className={`money-toggle${values?.transferred ? ' is-on' : ''}`}>
                  <button
                    type="button"
                    className="money-toggle-btn"
                    disabled={paid}
                    onClick={() => {
                      const on = !values?.transferred
                      form.setFieldValue('transferred', on)
                      if (on && !form.getFieldValue('transferredAt')) form.setFieldValue('transferredAt', dayjs())
                    }}
                  >
                    {values?.transferred ? <CheckCircleFilled /> : <span className="money-toggle-dot" />}
                    <span>
                      <span className="money-toggle-label">Đã chuyển tiền CTV</span>
                      {(paid ? deal!.ctvTotal : result?.ctvTotal) !== undefined && (
                        <span className="money-toggle-amount money">
                          {formatVND(paid ? deal!.ctvTotal : result!.ctvTotal)}
                        </span>
                      )}
                    </span>
                  </button>
                  {paid ? (
                    <div className="money-toggle-note">
                      Ngày {dayjs(deal!.payout!.paidAt).format('DD/MM/YYYY')}, huỷ ở trang Trả tiền CTV
                    </div>
                  ) : (
                    values?.transferred && (
                      <Form.Item name="transferredAt" noStyle>
                        <DatePicker
                          format="DD/MM/YYYY"
                          allowClear={false}
                          inputReadOnly={isMobile}
                          style={{ width: '100%', marginTop: 6 }}
                        />
                      </Form.Item>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          <Row gutter={10}>
            <Col span={8}>
              <Form.Item name="rateBps" label="% HH gốc" rules={[{ required: true, message: 'Nhập %' }]}>
                <PercentInput style={{ width: '100%' }} disabled={paid} placeholder="40" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="deductionBps" label="% trừ">
                <PercentInput
                  style={{ width: '100%' }}
                  disabled={paid || (deal ? deal.isOwnerSnapshot : ctv?.isOwner)}
                  placeholder={String(defaultDeduction / 100)}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="bonus" label="Thưởng CTV">
                <MoneyInput placeholder="0" disabled={paid} />
              </Form.Item>
            </Col>
          </Row>

          {result && (
            <div className="money-strip">
              {[
                { label: 'Nhận về', value: result.grossCommission },
                { label: 'Trả CTV', value: result.ctvTotal },
                { label: 'Lãi', value: result.profit, color: result.profit >= 0 ? '#237804' : '#cf1322' },
              ].map((x) => (
                <div key={x.label}>
                  <div className="money-strip-label">{x.label}</div>
                  <div className="money" style={{ fontWeight: 600, color: x.color }}>
                    {formatVND(x.value)}
                  </div>
                </div>
              ))}
              {values?.status !== 'DA_CHOT' && <div className="money-strip-note">Tạm tính, chỉ tính khi chốt</div>}
            </div>
          )}

          <Form.Item name="note" label="Ghi chú">
            <Input.TextArea
              autoSize={{ minRows: 2, maxRows: 5 }}
              placeholder="Khách fix 200k, lộc 100k... (không tự trừ tiền)"
            />
          </Form.Item>
          <Form.Item name="priceText" hidden>
            <Input />
          </Form.Item>
        </Form>
      </Card>
      <div className="deal-page-footer">
        {!isMobile && (
          <Typography.Text type="secondary" style={{ fontSize: 12, marginRight: 'auto' }}>
            Ctrl + Enter để lưu
          </Typography.Text>
        )}
        {!isMobile && <Button onClick={onClose}>Huỷ</Button>}
        {!deal && (
          <Button size={isMobile ? 'large' : 'middle'} onClick={() => submit(true)} loading={saving}>
            Lưu & thêm tiếp
          </Button>
        )}
        <Button size={isMobile ? 'large' : 'middle'} type="primary" onClick={() => submit(false)} loading={saving}>
          Lưu
        </Button>
      </div>
    </div>
  )
}
