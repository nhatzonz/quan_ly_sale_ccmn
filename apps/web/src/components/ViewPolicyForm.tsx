import { Checkbox, Col, DatePicker, Row, Typography } from 'antd'
import dayjs from 'dayjs'
import type { ViewPolicyDto } from '@ccmn/shared'
import { STATUS_OPTIONS } from './StatusTag'

type FlagKey = { [K in keyof ViewPolicyDto]: ViewPolicyDto[K] extends boolean ? K : never }[keyof ViewPolicyDto]

const GROUPS: Array<{ title: string; items: Array<{ key: FlagKey; label: string }> }> = [
  {
    title: 'Thông tin phòng',
    items: [
      { key: 'showRoomCode', label: 'Mã phòng' },
      { key: 'showAddress', label: 'Địa chỉ' },
      { key: 'showPrice', label: 'Giá phòng' },
      { key: 'showViewDate', label: 'Ngày xem' },
      { key: 'showCustomerName', label: 'Tên khách' },
      { key: 'showCustomerPhone', label: 'SĐT khách' },
      { key: 'showNote', label: 'Ghi chú' },
    ],
  },
  {
    title: 'Tiền của CTV',
    items: [
      { key: 'showCtvRate', label: '% hoa hồng CTV' },
      { key: 'showCtvCommission', label: 'Tiền hoa hồng' },
      { key: 'showBonus', label: 'Tiền thưởng' },
      { key: 'showPaymentStatus', label: 'Đã nhận / chưa nhận' },
      { key: 'showPayoutHistory', label: 'Lịch sử nhận tiền' },
    ],
  },
]

interface Props {
  value: ViewPolicyDto
  onChange: (value: ViewPolicyDto) => void
  disabled?: boolean
}

/**
 * Chọn những gì CTV được xem. HH nhận về, % gốc và lãi
 * không bao giờ hiện cho CTV nên không có trong danh sách.
 */
export function ViewPolicyForm({ value, onChange, disabled }: Props) {
  const set = (patch: Partial<ViewPolicyDto>) => onChange({ ...value, ...patch })
  return (
    <div>
      <Row gutter={[16, 12]}>
        {GROUPS.map((g) => (
          <Col key={g.title} xs={24} sm={12}>
            <Typography.Text strong>{g.title}</Typography.Text>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
              {g.items.map((it) => (
                <Checkbox
                  key={it.key}
                  checked={value[it.key]}
                  disabled={disabled}
                  onChange={(e) => set({ [it.key]: e.target.checked })}
                >
                  {it.label}
                </Checkbox>
              ))}
            </div>
          </Col>
        ))}
        <Col xs={24} sm={12}>
          <Typography.Text strong>Phòng được xem theo trạng thái</Typography.Text>
          <Checkbox.Group
            style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}
            disabled={disabled}
            value={value.visibleStatuses}
            options={STATUS_OPTIONS}
            onChange={(v) => v.length > 0 && set({ visibleStatuses: v })}
          />
        </Col>
        <Col xs={24} sm={12}>
          <Typography.Text strong>Chỉ xem phòng từ ngày</Typography.Text>
          <DatePicker
            style={{ display: 'flex', marginTop: 6 }}
            format="DD/MM/YYYY"
            placeholder="Không giới hạn"
            disabled={disabled}
            value={value.visibleFrom ? dayjs(value.visibleFrom) : null}
            onChange={(d) => set({ visibleFrom: d ? d.format('YYYY-MM-DD') : null })}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Ẩn các phòng cũ trước ngày này (theo ngày xem)
          </Typography.Text>
        </Col>
      </Row>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 12, marginBottom: 0 }}>
        CTV không bao giờ thấy: HH bạn nhận về, % gốc, % trừ, lãi của bạn, ghi chú nội bộ và phòng của CTV khác.
        <br />
        Khi bấm vào một phòng, CTV luôn thấy nguyên form đã gửi của phòng đó, gồm cả SĐT khách.
      </Typography.Paragraph>
    </div>
  )
}
